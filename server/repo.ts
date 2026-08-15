// Repository layer: all CRUD against SQLite. Each function takes a DatabaseSync,
// so tests can run against an in-memory database.

import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { reverseConnectionLabel } from '../shared/logic';
import type {
  Circle,
  ConnectionLabel,
  GiftStatus,
  InteractionType,
  ImportantDateType,
} from '../shared/types';

export const nowISO = () => new Date().toISOString();

export interface PersonRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  company: string | null;
  city: string | null;
  timezone: string | null;
  circle: Circle;
  cadence_override_days: number | null;
  checkins_enabled: number;
  snooze_until: string | null;
  met_where: string | null;
  met_when: string | null;
  notes: string | null;
  has_photo: number;
  created_at: string;
  updated_at: string;
}

export interface PersonInput {
  name: string;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  company?: string | null;
  city?: string | null;
  timezone?: string | null;
  circle?: Circle;
  cadenceOverrideDays?: number | null;
  checkinsEnabled?: boolean;
  snoozeUntil?: string | null;
  metWhere?: string | null;
  metWhen?: string | null;
  notes?: string | null;
  tags?: string[];
}

export interface PhotoPayload {
  buffer: Buffer | null;
  mime: string | null;
}

function personFromRow(row: any): PersonRow {
  return { ...row, has_photo: row.has_photo ? 1 : 0 };
}

const PERSON_COLUMNS = `
  p.id, p.name, p.email, p.phone, p.job_title, p.company, p.city, p.timezone,
  p.circle, p.cadence_override_days, p.checkins_enabled, p.snooze_until,
  p.met_where, p.met_when, p.notes,
  CASE WHEN p.photo IS NULL THEN 0 ELSE 1 END AS has_photo,
  p.created_at, p.updated_at
`;

export interface PersonFilters {
  search?: string;
  circle?: Circle;
  tag?: string;
  /** When true, also match notes and tags (used by global search). */
  deep?: boolean;
}

export function listPeopleRows(db: DatabaseSync, filters: PersonFilters = {}): PersonRow[] {
  const where: string[] = [];
  const params: any[] = [];
  if (filters.search) {
    const q = `%${filters.search}%`;
    if (filters.deep) {
      where.push(
        '(p.name LIKE ? OR p.email LIKE ? OR p.phone LIKE ? OR p.company LIKE ? OR p.job_title LIKE ? OR p.notes LIKE ? OR EXISTS (SELECT 1 FROM tags t2 WHERE t2.person_id = p.id AND t2.tag LIKE ?))',
      );
      params.push(q, q, q, q, q, q, q);
    } else {
      where.push('(p.name LIKE ? OR p.email LIKE ? OR p.phone LIKE ? OR p.company LIKE ? OR p.job_title LIKE ?)');
      params.push(q, q, q, q, q);
    }
  }
  if (filters.circle) {
    where.push('p.circle = ?');
    params.push(filters.circle);
  }
  if (filters.tag) {
    where.push('EXISTS (SELECT 1 FROM tags t WHERE t.person_id = p.id AND t.tag = ?)');
    params.push(filters.tag);
  }
  const sql = `SELECT ${PERSON_COLUMNS} FROM people p ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.name COLLATE NOCASE`;
  return (db.prepare(sql).all(...params) as any[]).map(personFromRow);
}

export function getPersonRow(db: DatabaseSync, id: string): PersonRow | null {
  const row = db.prepare(`SELECT ${PERSON_COLUMNS} FROM people p WHERE p.id = ?`).get(id) as any;
  return row ? personFromRow(row) : null;
}

export function tagsForPerson(db: DatabaseSync, personId: string): string[] {
  return (db.prepare('SELECT tag FROM tags WHERE person_id = ? ORDER BY tag').all(personId) as any[]).map((r) => r.tag);
}

export function tagsForPeople(db: DatabaseSync, ids: string[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`SELECT person_id, tag FROM tags WHERE person_id IN (${placeholders}) ORDER BY tag`).all(...ids) as any[];
  for (const r of rows) {
    if (!map.has(r.person_id)) map.set(r.person_id, []);
    map.get(r.person_id)!.push(r.tag);
  }
  return map;
}

export function lastContactedForPeople(db: DatabaseSync, ids: string[]): Map<string, string> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`SELECT person_id, MAX(date) AS d FROM interactions WHERE person_id IN (${placeholders}) GROUP BY person_id`).all(...ids) as any[];
  for (const r of rows) map.set(r.person_id, r.d);
  return map;
}

export function latestNewsForPeople(db: DatabaseSync, ids: string[]): Map<string, { id: string; text: string; date: string }> {
  const map = new Map<string, { id: string; text: string; date: string }>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`SELECT id, person_id, text, date FROM news WHERE person_id IN (${placeholders})`).all(...ids) as any[];
  const byPerson = new Map<string, any[]>();
  for (const r of rows) {
    if (!byPerson.has(r.person_id)) byPerson.set(r.person_id, []);
    byPerson.get(r.person_id)!.push(r);
  }
  for (const [pid, list] of byPerson) {
    list.sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1));
    map.set(pid, { id: list[0].id, text: list[0].text, date: list[0].date });
  }
  return map;
}

export function createPerson(db: DatabaseSync, input: PersonInput, photo: PhotoPayload | null = null): PersonRow {
  const id = randomUUID();
  const now = nowISO();
  const circle = input.circle ?? 'close';
  db.prepare(`
    INSERT INTO people (id, name, email, phone, job_title, company, city, timezone, circle,
      cadence_override_days, checkins_enabled, snooze_until, met_where, met_when, notes,
      photo, photo_type, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name.trim(),
    input.email ?? null,
    input.phone ?? null,
    input.jobTitle ?? null,
    input.company ?? null,
    input.city ?? null,
    input.timezone ?? null,
    circle,
    input.cadenceOverrideDays ?? null,
    input.checkinsEnabled === false ? 0 : 1,
    input.snoozeUntil ?? null,
    input.metWhere ?? null,
    input.metWhen ?? null,
    input.notes ?? null,
    photo?.buffer ?? null,
    photo?.mime ?? null,
    now,
    now,
  );
  if (input.tags && input.tags.length > 0) setTags(db, id, input.tags);
  return getPersonRow(db, id)!;
}

export function updatePerson(
  db: DatabaseSync,
  id: string,
  input: Partial<PersonInput>,
  photo: PhotoPayload | 'keep' | 'clear' = 'keep',
): PersonRow | null {
  const existing = getPersonRow(db, id);
  if (!existing) return null;
  const now = nowISO();
  const set: string[] = [];
  const params: any[] = [];

  const map: [string, keyof PersonInput][] = [
    ['name', 'name'],
    ['email', 'email'],
    ['phone', 'phone'],
    ['job_title', 'jobTitle'],
    ['company', 'company'],
    ['city', 'city'],
    ['timezone', 'timezone'],
    ['circle', 'circle'],
    ['cadence_override_days', 'cadenceOverrideDays'],
    ['snooze_until', 'snoozeUntil'],
    ['met_where', 'metWhere'],
    ['met_when', 'metWhen'],
    ['notes', 'notes'],
  ];
  for (const [col, key] of map) {
    if (key in input) {
      set.push(`${col} = ?`);
      params.push(input[key] ?? null);
    }
  }
  if ('checkinsEnabled' in input) {
    set.push('checkins_enabled = ?');
    params.push(input.checkinsEnabled === false ? 0 : 1);
  }
  if (photo === 'clear') {
    set.push('photo = NULL', 'photo_type = NULL');
  } else if (photo !== 'keep' && photo !== null) {
    set.push('photo = ?', 'photo_type = ?');
    params.push(photo.buffer, photo.mime);
  }
  if (set.length === 0 && (photo === 'keep' || photo === null) && !('tags' in input)) return existing;
  set.push('updated_at = ?');
  params.push(now);
  params.push(id);
  db.prepare(`UPDATE people SET ${set.join(', ')} WHERE id = ?`).run(...params);

  if ('tags' in input) {
    db.prepare('DELETE FROM tags WHERE person_id = ?').run(id);
    if (input.tags && input.tags.length > 0) setTags(db, id, input.tags);
  }
  return getPersonRow(db, id);
}

export function deletePerson(db: DatabaseSync, id: string): boolean {
  const res = db.prepare('DELETE FROM people WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function setTags(db: DatabaseSync, personId: string, tags: string[]): void {
  const clean = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)));
  const ins = db.prepare('INSERT OR IGNORE INTO tags (person_id, tag) VALUES (?, ?)');
  for (const t of clean) ins.run(personId, t);
}

export function listAllTags(db: DatabaseSync): string[] {
  return (db.prepare('SELECT DISTINCT tag FROM tags ORDER BY tag COLLATE NOCASE').all() as any[]).map((r) => r.tag);
}

// ---- Interactions ----

export function createInteraction(
  db: DatabaseSync,
  personId: string,
  type: InteractionType,
  date: string,
  notes: string | null,
): any {
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO interactions (id, person_id, type, date, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, personId, type, date, notes ?? null, now);
  return getInteraction(db, id);
}

export function getInteraction(db: DatabaseSync, id: string): any {
  return db.prepare('SELECT id, person_id AS personId, type, date, notes, created_at AS createdAt FROM interactions WHERE id = ?').get(id);
}

export function listInteractionsByPerson(db: DatabaseSync, personId: string): any[] {
  return db.prepare(
    'SELECT id, person_id AS personId, type, date, notes, created_at AS createdAt FROM interactions WHERE person_id = ? ORDER BY date DESC, created_at DESC',
  ).all(personId);
}

export function updateInteraction(db: DatabaseSync, id: string, input: { type?: InteractionType; date?: string; notes?: string | null }): any | null {
  const existing = getInteraction(db, id);
  if (!existing) return null;
  const set: string[] = [];
  const params: any[] = [];
  if ('type' in input) { set.push('type = ?'); params.push(input.type); }
  if ('date' in input) { set.push('date = ?'); params.push(input.date); }
  if ('notes' in input) { set.push('notes = ?'); params.push(input.notes ?? null); }
  if (set.length === 0) return existing;
  params.push(id);
  db.prepare(`UPDATE interactions SET ${set.join(', ')} WHERE id = ?`).run(...params);
  return getInteraction(db, id);
}

export function deleteInteraction(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM interactions WHERE id = ?').run(id).changes) > 0;
}

// ---- Important dates ----

export interface DateInput {
  type: ImportantDateType;
  label?: string | null;
  month: number;
  day: number;
  year?: number | null;
}

export function createImportantDate(db: DatabaseSync, personId: string, input: DateInput): any {
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO important_dates (id, person_id, type, label, month, day, year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, personId, input.type, input.label ?? null, input.month, input.day, input.year ?? null, now);
  return getImportantDate(db, id);
}

export function getImportantDate(db: DatabaseSync, id: string): any {
  return db.prepare('SELECT id, person_id AS personId, type, label, month, day, year, created_at AS createdAt FROM important_dates WHERE id = ?').get(id);
}

export function updateImportantDate(db: DatabaseSync, id: string, input: Partial<DateInput>): any | null {
  const existing = getImportantDate(db, id);
  if (!existing) return null;
  const set: string[] = [];
  const params: any[] = [];
  if ('type' in input) { set.push('type = ?'); params.push(input.type); }
  if ('label' in input) { set.push('label = ?'); params.push(input.label ?? null); }
  if ('month' in input) { set.push('month = ?'); params.push(input.month); }
  if ('day' in input) { set.push('day = ?'); params.push(input.day); }
  if ('year' in input) { set.push('year = ?'); params.push(input.year ?? null); }
  if (set.length === 0) return existing;
  params.push(id);
  db.prepare(`UPDATE important_dates SET ${set.join(', ')} WHERE id = ?`).run(...params);
  return getImportantDate(db, id);
}

export function deleteImportantDate(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM important_dates WHERE id = ?').run(id).changes) > 0;
}

export function listImportantDatesByPerson(db: DatabaseSync, personId: string): any[] {
  return db.prepare('SELECT id, person_id AS personId, type, label, month, day, year, created_at AS createdAt FROM important_dates WHERE person_id = ? ORDER BY month, day').all(personId);
}

// ---- Facts ----

export function createFact(db: DatabaseSync, personId: string, text: string): any {
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO facts (id, person_id, text, created_at) VALUES (?, ?, ?, ?)').run(id, personId, text, now);
  return getFact(db, id);
}

export function getFact(db: DatabaseSync, id: string): any {
  return db.prepare('SELECT id, person_id AS personId, text, created_at AS createdAt FROM facts WHERE id = ?').get(id);
}

export function updateFact(db: DatabaseSync, id: string, text: string): any | null {
  const existing = getFact(db, id);
  if (!existing) return null;
  db.prepare('UPDATE facts SET text = ? WHERE id = ?').run(text, id);
  return getFact(db, id);
}

export function deleteFact(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM facts WHERE id = ?').run(id).changes) > 0;
}

export function listFactsByPerson(db: DatabaseSync, personId: string): any[] {
  return db.prepare('SELECT id, person_id AS personId, text, created_at AS createdAt FROM facts WHERE person_id = ? ORDER BY created_at DESC').all(personId);
}

// ---- News ----

export function createNews(db: DatabaseSync, personId: string, text: string, date: string): any {
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO news (id, person_id, text, date, created_at) VALUES (?, ?, ?, ?, ?)').run(id, personId, text, date, now);
  return getNews(db, id);
}

export function getNews(db: DatabaseSync, id: string): any {
  return db.prepare('SELECT id, person_id AS personId, text, date, created_at AS createdAt FROM news WHERE id = ?').get(id);
}

export function updateNews(db: DatabaseSync, id: string, input: { text?: string; date?: string }): any | null {
  const existing = getNews(db, id);
  if (!existing) return null;
  const set: string[] = [];
  const params: any[] = [];
  if ('text' in input) { set.push('text = ?'); params.push(input.text); }
  if ('date' in input) { set.push('date = ?'); params.push(input.date); }
  if (set.length === 0) return existing;
  params.push(id);
  db.prepare(`UPDATE news SET ${set.join(', ')} WHERE id = ?`).run(...params);
  return getNews(db, id);
}

export function deleteNews(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM news WHERE id = ?').run(id).changes) > 0;
}

export function listNewsByPerson(db: DatabaseSync, personId: string): any[] {
  return db.prepare('SELECT id, person_id AS personId, text, date, created_at AS createdAt FROM news WHERE person_id = ? ORDER BY date DESC, created_at DESC').all(personId);
}

// ---- Reminders ----

export function createReminder(db: DatabaseSync, personId: string, text: string, dueDate: string, repeat: ReminderRepeat = 'none'): any {
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO reminders (id, person_id, text, due_date, done, repeat, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)').run(id, personId, text, dueDate, repeat, now);
  return getReminder(db, id);
}

export function getReminder(db: DatabaseSync, id: string): any {
  return db.prepare('SELECT id, person_id AS personId, text, due_date AS dueDate, done, repeat, created_at AS createdAt FROM reminders WHERE id = ?').get(id);
}

export type ReminderRepeat = 'none' | 'weekly' | 'monthly' | 'yearly';

export function updateReminder(
  db: DatabaseSync,
  id: string,
  input: { text?: string; dueDate?: string; done?: boolean; repeat?: ReminderRepeat },
): any | null {
  const existing = getReminder(db, id);
  if (!existing) return null;
  const set: string[] = [];
  const params: any[] = [];
  if ('text' in input) { set.push('text = ?'); params.push(input.text); }
  if ('dueDate' in input) { set.push('due_date = ?'); params.push(input.dueDate); }
  if ('repeat' in input) { set.push('repeat = ?'); params.push(input.repeat ?? 'none'); }
  if ('done' in input) { set.push('done = ?'); params.push(input.done ? 1 : 0); }
  if (set.length === 0) return existing;
  params.push(id);
  db.prepare(`UPDATE reminders SET ${set.join(', ')} WHERE id = ?`).run(...params);
  return getReminder(db, id);
}

/** Next ISO due date for a repeating reminder. */
export function nextRepeatDue(dueDate: string, repeat: ReminderRepeat): string {
  const [y, m, d] = dueDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (repeat === 'weekly') dt.setUTCDate(dt.getUTCDate() + 7);
  else if (repeat === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (repeat === 'yearly') dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt.toISOString().slice(0, 10);
}

export function deleteReminder(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM reminders WHERE id = ?').run(id).changes) > 0;
}

export function listRemindersByPerson(db: DatabaseSync, personId: string): any[] {
  return db.prepare('SELECT id, person_id AS personId, text, due_date AS dueDate, done, repeat, created_at AS createdAt FROM reminders WHERE person_id = ? ORDER BY done ASC, due_date ASC').all(personId);
}

export function listAllReminders(db: DatabaseSync): any[] {
  return db.prepare('SELECT id, person_id AS personId, text, due_date AS dueDate, done, repeat, created_at AS createdAt FROM reminders ORDER BY due_date ASC').all();
}

// ---- Gifts ----

export interface GiftInput {
  status: GiftStatus;
  description: string;
  occasion?: string | null;
  date?: string | null;
}

export function createGift(db: DatabaseSync, personId: string, input: GiftInput): any {
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO gifts (id, person_id, status, description, occasion, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, personId, input.status, input.description, input.occasion ?? null, input.date ?? null, now);
  return getGift(db, id);
}

export function getGift(db: DatabaseSync, id: string): any {
  return db.prepare('SELECT id, person_id AS personId, status, description, occasion, date, created_at AS createdAt FROM gifts WHERE id = ?').get(id);
}

export function updateGift(db: DatabaseSync, id: string, input: Partial<GiftInput>): any | null {
  const existing = getGift(db, id);
  if (!existing) return null;
  const set: string[] = [];
  const params: any[] = [];
  if ('status' in input) { set.push('status = ?'); params.push(input.status); }
  if ('description' in input) { set.push('description = ?'); params.push(input.description); }
  if ('occasion' in input) { set.push('occasion = ?'); params.push(input.occasion ?? null); }
  if ('date' in input) { set.push('date = ?'); params.push(input.date ?? null); }
  if (set.length === 0) return existing;
  params.push(id);
  db.prepare(`UPDATE gifts SET ${set.join(', ')} WHERE id = ?`).run(...params);
  return getGift(db, id);
}

export function deleteGift(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM gifts WHERE id = ?').run(id).changes) > 0;
}

export function listGiftsByPerson(db: DatabaseSync, personId: string): any[] {
  return db.prepare('SELECT id, person_id AS personId, status, description, occasion, date, created_at AS createdAt FROM gifts WHERE person_id = ? ORDER BY created_at DESC').all(personId);
}

// ---- Connections ----

export interface ConnectionRow {
  id: string;
  person_a: string;
  person_b: string;
  label: ConnectionLabel;
  created_at: string;
}

/**
 * Create a connection. The pair is stored in canonical id order; if the ids
 * are swapped the label is reversed so the meaning is preserved.
 */
export function createConnection(db: DatabaseSync, a: string, b: string, label: ConnectionLabel): ConnectionRow | null {
  if (a === b) return null;
  let pa = a;
  let pb = b;
  let lab = label;
  if (pa > pb) {
    [pa, pb] = [pb, pa];
    lab = reverseConnectionLabel(lab) as ConnectionLabel;
  }
  const existing = db.prepare('SELECT * FROM connections WHERE person_a = ? AND person_b = ?').get(pa, pb) as any;
  if (existing) return existing as unknown as ConnectionRow;
  const id = randomUUID();
  const now = nowISO();
  db.prepare('INSERT INTO connections (id, person_a, person_b, label, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, pa, pb, lab, now);
  return db.prepare('SELECT * FROM connections WHERE id = ?').get(id) as unknown as ConnectionRow;
}

export function deleteConnection(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM connections WHERE id = ?').run(id).changes) > 0;
}

export function listConnectionsForPerson(db: DatabaseSync, personId: string): ConnectionRow[] {
  const rows = db.prepare('SELECT * FROM connections WHERE person_a = ? OR person_b = ?').all(personId, personId) as any[];
  return rows as ConnectionRow[];
}

// ---- Photos ----

export function getPhoto(db: DatabaseSync, id: string): { buffer: Uint8Array | null; mime: string | null } {
  const row = db.prepare('SELECT photo, photo_type AS mime FROM people WHERE id = ?').get(id) as any;
  if (!row || !row.photo) return { buffer: null, mime: null };
  return { buffer: row.photo, mime: row.mime };
}

export function setPhoto(db: DatabaseSync, id: string, buffer: Buffer, mime: string): void {
  db.prepare('UPDATE people SET photo = ?, photo_type = ?, updated_at = ? WHERE id = ?').run(buffer, mime, nowISO(), id);
}

export function clearPhoto(db: DatabaseSync, id: string): void {
  db.prepare('UPDATE people SET photo = NULL, photo_type = NULL, updated_at = ? WHERE id = ?').run(nowISO(), id);
}

// ---- Timeline ----

export function getTimelineRows(
  db: DatabaseSync,
  opts: { personId?: string; kind?: string },
): any[] {
  const personFilter = opts.personId ? 'AND person_id = ?' : '';
  const personParam = opts.personId ? [opts.personId] : [];
  const items: any[] = [];

  if (!opts.kind || opts.kind === 'interaction') {
    const rows = db.prepare(`SELECT id, person_id AS personId, type, date, notes, created_at AS createdAt FROM interactions WHERE 1=1 ${personFilter}`).all(...personParam) as any[];
    for (const r of rows) items.push({ ...r, kind: 'interaction', text: r.notes || '' });
  }
  if (!opts.kind || opts.kind === 'news') {
    const rows = db.prepare(`SELECT id, person_id AS personId, 'news' AS type, date, text, NULL AS notes, created_at AS createdAt FROM news WHERE 1=1 ${personFilter}`).all(...personParam) as any[];
    for (const r of rows) items.push({ ...r, kind: 'news' });
  }
  if (!opts.kind || opts.kind === 'reminder') {
    const rows = db.prepare(`SELECT id, person_id AS personId, 'reminder' AS type, due_date AS date, text, NULL AS notes, created_at AS createdAt FROM reminders WHERE done = 1 ${personFilter}`).all(...personParam) as any[];
    for (const r of rows) items.push({ ...r, kind: 'reminder' });
  }
  return items;
}

export function countPeople(db: DatabaseSync): number {
  const row = db.prepare('SELECT COUNT(*) AS c FROM people').get() as any;
  return Number(row.c);
}

export function hasAnyData(db: DatabaseSync): boolean {
  return countPeople(db) > 0;
}

// ---- Tags: management + colors ----

export function getTagColors(db: DatabaseSync): Record<string, string> {
  const rows = db.prepare('SELECT tag, color FROM tag_colors').all() as any[];
  const map: Record<string, string> = {};
  for (const r of rows) map[r.tag] = r.color;
  return map;
}

export function setTagColor(db: DatabaseSync, tag: string, color: string | null): void {
  if (!color) {
    db.prepare('DELETE FROM tag_colors WHERE tag = ?').run(tag);
  } else {
    db.prepare('INSERT INTO tag_colors (tag, color) VALUES (?, ?) ON CONFLICT(tag) DO UPDATE SET color = excluded.color').run(tag, color);
  }
}

export function renameTag(db: DatabaseSync, from: string, to: string): number {
  const clean = to.trim();
  if (!clean || clean === from) return 0;
  // Move rows to the new name, merging with any existing rows of that name.
  db.prepare('INSERT OR IGNORE INTO tags (person_id, tag) SELECT person_id, ? FROM tags WHERE tag = ?').run(clean, from);
  const res = db.prepare('DELETE FROM tags WHERE tag = ?').run(from);
  // Carry the color over.
  const color = getTagColors(db)[from];
  if (color) setTagColor(db, clean, color);
  db.prepare('DELETE FROM tag_colors WHERE tag = ?').run(from);
  return Number(res.changes);
}

export function deleteTag(db: DatabaseSync, tag: string): number {
  const res = db.prepare('DELETE FROM tags WHERE tag = ?').run(tag);
  db.prepare('DELETE FROM tag_colors WHERE tag = ?').run(tag);
  return Number(res.changes);
}

// ---- Trash (undo for person deletion) ----

export interface TrashItem {
  id: string;
  kind: string;
  data: string;
  createdAt: string;
}

/** Full snapshot of a person and everything about them, as JSON. */
export function snapshotPerson(db: DatabaseSync, id: string): string | null {
  const row = db.prepare('SELECT * FROM people WHERE id = ?').get(id) as any;
  if (!row) return null;
  const photo = getPhoto(db, id);
  const snapshot: any = {
    person: row,
    photo: photo.buffer ? { buffer: Buffer.from(photo.buffer).toString('base64'), mime: photo.mime } : null,
    tags: tagsForPerson(db, id),
    interactions: db.prepare('SELECT * FROM interactions WHERE person_id = ?').all(id),
    importantDates: db.prepare('SELECT * FROM important_dates WHERE person_id = ?').all(id),
    facts: db.prepare('SELECT * FROM facts WHERE person_id = ?').all(id),
    news: db.prepare('SELECT * FROM news WHERE person_id = ?').all(id),
    reminders: db.prepare('SELECT * FROM reminders WHERE person_id = ?').all(id),
    gifts: db.prepare('SELECT * FROM gifts WHERE person_id = ?').all(id),
    connections: db.prepare('SELECT person_a, person_b, label, created_at FROM connections WHERE person_a = ? OR person_b = ?').all(id, id),
  };
  return JSON.stringify(snapshot);
}

export function putInTrash(db: DatabaseSync, id: string, kind: string, data: string): void {
  db.prepare('INSERT INTO trash (id, kind, data, created_at) VALUES (?, ?, ?, ?)').run(randomUUID(), kind, data, nowISO());
}

export function listTrash(db: DatabaseSync): TrashItem[] {
  return (db.prepare('SELECT id, kind, data, created_at AS createdAt FROM trash ORDER BY created_at DESC').all() as any[]).map((r) => ({
    id: r.id,
    kind: r.kind,
    data: r.data,
    createdAt: r.createdAt,
  }));
}

export function getTrash(db: DatabaseSync, id: string): TrashItem | null {
  const r = db.prepare('SELECT id, kind, data, created_at AS createdAt FROM trash WHERE id = ?').get(id) as any;
  return r ? { id: r.id, kind: r.kind, data: r.data, createdAt: r.createdAt } : null;
}

export function removeFromTrash(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM trash WHERE id = ?').run(id).changes) > 0;
}

/** Restore a snapshotted person (undo delete). Returns the restored row or null. */
export function restorePerson(db: DatabaseSync, trashId: string): PersonRow | null {
  const item = getTrash(db, trashId);
  if (!item) return null;
  const s = JSON.parse(item.data);
  const p = s.person as any;
  const insert = db.prepare(
    `INSERT INTO people (id, name, email, phone, job_title, company, city, timezone, circle,
      cadence_override_days, checkins_enabled, snooze_until, met_where, met_when, notes,
      photo, photo_type, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  insert.run(
    p.id, p.name, p.email, p.phone, p.job_title, p.company, p.city, p.timezone, p.circle,
    p.cadence_override_days, p.checkins_enabled, p.snooze_until, p.met_where, p.met_when, p.notes,
    s.photo && s.photo.buffer ? Buffer.from(s.photo.buffer, 'base64') : null,
    s.photo ? s.photo.mime : null,
    p.created_at, p.updated_at,
  );
  for (const t of s.tags ?? []) setTags(db, p.id, [t]);
  const insInt = db.prepare('INSERT INTO interactions (id, person_id, type, date, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  for (const r of s.interactions ?? []) insInt.run(r.id, r.person_id, r.type, r.date, r.notes, r.created_at);
  const insDate = db.prepare('INSERT INTO important_dates (id, person_id, type, label, month, day, year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  for (const r of s.importantDates ?? []) insDate.run(r.id, r.person_id, r.type, r.label, r.month, r.day, r.year, r.created_at);
  const insFact = db.prepare('INSERT INTO facts (id, person_id, text, created_at) VALUES (?, ?, ?, ?)');
  for (const r of s.facts ?? []) insFact.run(r.id, r.person_id, r.text, r.created_at);
  const insNews = db.prepare('INSERT INTO news (id, person_id, text, date, created_at) VALUES (?, ?, ?, ?, ?)');
  for (const r of s.news ?? []) insNews.run(r.id, r.person_id, r.text, r.date, r.created_at);
  const insRem = db.prepare('INSERT INTO reminders (id, person_id, text, due_date, done, repeat, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const r of s.reminders ?? []) insRem.run(r.id, r.person_id, r.text, r.due_date, r.done, r.repeat ?? 'none', r.created_at);
  const insGift = db.prepare('INSERT INTO gifts (id, person_id, status, description, occasion, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const r of s.gifts ?? []) insGift.run(r.id, r.person_id, r.status, r.description, r.occasion, r.date, r.created_at);
  // Recreate connections (guarding against already-restored people).
  const insConn = db.prepare('INSERT OR IGNORE INTO connections (id, person_a, person_b, label, created_at) VALUES (?, ?, ?, ?, ?)');
  for (const r of s.connections ?? []) insConn.run(randomUUID(), r.person_a, r.person_b, r.label, r.created_at);
  removeFromTrash(db, trashId);
  return getPersonRow(db, p.id);
}

