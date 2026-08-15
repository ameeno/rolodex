import { DatabaseSync } from 'node:sqlite'
import type {
  Cadence,
  CheckInStatus,
  Circle,
  Connection,
  Fact,
  Gift,
  GiftStatus,
  ImportantDate,
  ImportantDateKind,
  Interaction,
  InteractionType,
  News,
  Person,
  PersonInput,
  PersonWithMeta,
  Reminder,
  TimelineEvent,
  UpcomingDateInfo,
} from '../shared/types'
import { CIRCLES } from '../shared/constants'
import { computeStatus, daysOverdue } from '../shared/status'
import { upcomingDates } from '../shared/dates'

export interface ConnectionRow extends Connection {
  other_first: string
  other_last: string
  other_photo: string | null
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS people (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  photo TEXT,
  email TEXT,
  phone TEXT,
  job_title TEXT,
  company TEXT,
  city TEXT,
  time_zone TEXT,
  circle TEXT NOT NULL DEFAULT 'wider',
  cadence_override TEXT,
  snooze_until TEXT,
  how_met TEXT,
  where_met TEXT,
  when_met TEXT,
  notes TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_interactions_person ON interactions(person_id, date DESC);

CREATE TABLE IF NOT EXISTS facts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_facts_person ON facts(person_id);

CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_news_person ON news(person_id, date DESC);

CREATE TABLE IF NOT EXISTS important_dates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  year INTEGER,
  month INTEGER NOT NULL,
  day INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dates_person ON important_dates(person_id);

CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  due_date TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reminders_person ON reminders(person_id);

CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'idea',
  name TEXT NOT NULL,
  occasion TEXT,
  date TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gifts_person ON gifts(person_id);

CREATE TABLE IF NOT EXISTS connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_a_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  person_b_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_connections_a ON connections(person_a_id);
CREATE INDEX IF NOT EXISTS idx_connections_b ON connections(person_b_id);
`

function parseTags(raw: string | null): string[] {
  try {
    const arr = JSON.parse(raw ?? '[]')
    return Array.isArray(arr) ? arr.filter((t) => typeof t === 'string') : []
  } catch {
    return []
  }
}

function parsePerson(row: Record<string, unknown>): Person {
  return {
    id: Number(row.id),
    first_name: String(row.first_name ?? ''),
    last_name: String(row.last_name ?? ''),
    photo: row.photo ? String(row.photo) : null,
    email: row.email ? String(row.email) : null,
    phone: row.phone ? String(row.phone) : null,
    job_title: row.job_title ? String(row.job_title) : null,
    company: row.company ? String(row.company) : null,
    city: row.city ? String(row.city) : null,
    time_zone: row.time_zone ? String(row.time_zone) : null,
    circle: row.circle as Circle,
    cadence_override: (row.cadence_override as Cadence | 'off' | null) ?? null,
    snooze_until: row.snooze_until ? String(row.snooze_until) : null,
    how_met: row.how_met ? String(row.how_met) : null,
    where_met: row.where_met ? String(row.where_met) : null,
    when_met: row.when_met ? String(row.when_met) : null,
    notes: row.notes ? String(row.notes) : null,
    tags: parseTags(row.tags as string | null),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }
}

export class RolodexDb {
  private db: DatabaseSync
  private personCols =
    'id, first_name, last_name, photo, email, phone, job_title, company, city, time_zone, circle, cadence_override, snooze_until, how_met, where_met, when_met, notes, tags, created_at, updated_at'

  constructor(db: DatabaseSync) {
    this.db = db
    db.exec('PRAGMA journal_mode = WAL;')
    db.exec('PRAGMA foreign_keys = ON;')
    this.migrate()
  }

  static open(path: string): RolodexDb {
    const db = new DatabaseSync(path)
    return new RolodexDb(db)
  }

  static memory(): RolodexDb {
    const db = new DatabaseSync(':memory:')
    return new RolodexDb(db)
  }

  private migrate(): void {
    this.db.exec(SCHEMA)
  }

  close(): void {
    this.db.close()
  }

  private now(): string {
    return new Date().toISOString()
  }

  private lastId(info: { lastInsertRowid: number | bigint }): number {
    return Number(info.lastInsertRowid)
  }

  // ---------------------------------------------------------------- people

  listPeople(): Person[] {
    const rows = this.db.prepare(`SELECT ${this.personCols} FROM people ORDER BY first_name, last_name`).all() as Record<string, unknown>[]
    return rows.map(parsePerson)
  }

  getPerson(id: number): Person | null {
    const row = this.db.prepare(`SELECT ${this.personCols} FROM people WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined
    return row ? parsePerson(row) : null
  }

  createPerson(input: PersonInput): Person {
    const now = this.now()
    const info = this.db
      .prepare(
        `INSERT INTO people
         (first_name, last_name, photo, email, phone, job_title, company, city, time_zone, circle, cadence_override, snooze_until, how_met, where_met, when_met, notes, tags, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.first_name ?? '',
        input.last_name ?? '',
        input.photo ?? null,
        input.email ?? null,
        input.phone ?? null,
        input.job_title ?? null,
        input.company ?? null,
        input.city ?? null,
        input.time_zone ?? null,
        input.circle ?? 'wider',
        input.cadence_override ?? null,
        input.snooze_until ?? null,
        input.how_met ?? null,
        input.where_met ?? null,
        input.when_met ?? null,
        input.notes ?? null,
        JSON.stringify(input.tags ?? []),
        now,
        now,
      )
    return this.getPerson(this.lastId(info))!
  }

  updatePerson(id: number, input: Partial<PersonInput>): Person | null {
    const existing = this.getPerson(id)
    if (!existing) return null
    const pick = <T,>(v: T | undefined, fallback: T): T => (v === undefined ? fallback : v)
    const merged = {
      first_name: input.first_name ?? existing.first_name,
      last_name: input.last_name ?? existing.last_name,
      photo: pick(input.photo, existing.photo),
      email: pick(input.email, existing.email),
      phone: pick(input.phone, existing.phone),
      job_title: pick(input.job_title, existing.job_title),
      company: pick(input.company, existing.company),
      city: pick(input.city, existing.city),
      time_zone: pick(input.time_zone, existing.time_zone),
      circle: input.circle ?? existing.circle,
      cadence_override: pick(input.cadence_override, existing.cadence_override),
      snooze_until: pick(input.snooze_until, existing.snooze_until),
      how_met: pick(input.how_met, existing.how_met),
      where_met: pick(input.where_met, existing.where_met),
      when_met: pick(input.when_met, existing.when_met),
      notes: pick(input.notes, existing.notes),
      tags: input.tags ?? existing.tags,
    }
    this.db
      .prepare(
        `UPDATE people SET
         first_name=?, last_name=?, photo=?, email=?, phone=?, job_title=?, company=?, city=?,
         time_zone=?, circle=?, cadence_override=?, snooze_until=?, how_met=?, where_met=?,
         when_met=?, notes=?, tags=?, updated_at=? WHERE id=?`,
      )
      .run(
        merged.first_name,
        merged.last_name,
        merged.photo,
        merged.email,
        merged.phone,
        merged.job_title,
        merged.company,
        merged.city,
        merged.time_zone,
        merged.circle,
        merged.cadence_override,
        merged.snooze_until,
        merged.how_met,
        merged.where_met,
        merged.when_met,
        merged.notes,
        JSON.stringify(merged.tags ?? []),
        this.now(),
        id,
      )
    return this.getPerson(id)
  }

  deletePerson(id: number): void {
    this.db.prepare('DELETE FROM people WHERE id = ?').run(id)
  }

  countPeople(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS c FROM people').get() as { c: number }
    return Number(row.c)
  }

  // ----------------------------------------------------------- interactions

  listInteractions(personId: number): Interaction[] {
    const rows = this.db
      .prepare(
        'SELECT id, person_id, type, date, notes, created_at FROM interactions WHERE person_id = ? ORDER BY date DESC, id DESC',
      )
      .all(personId) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      type: r.type as InteractionType,
      date: String(r.date),
      notes: r.notes ? String(r.notes) : null,
      created_at: String(r.created_at),
    }))
  }

  createInteraction(
    personId: number,
    input: { type: InteractionType; date: string; notes?: string | null },
  ): Interaction {
    const info = this.db
      .prepare(
        'INSERT INTO interactions (person_id, type, date, notes, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(personId, input.type, input.date, input.notes ?? null, this.now())
    const row = this.db
      .prepare(
        'SELECT id, person_id, type, date, notes, created_at FROM interactions WHERE id = ?',
      )
      .get(this.lastId(info)) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      type: row.type as InteractionType,
      date: String(row.date),
      notes: row.notes ? String(row.notes) : null,
      created_at: String(row.created_at),
    }
  }

  lastContacted(personId: number): string | null {
    const row = this.db
      .prepare('SELECT MAX(date) AS d FROM interactions WHERE person_id = ?')
      .get(personId) as { d: string | null }
    return row.d ?? null
  }

  deleteInteraction(id: number): void {
    this.db.prepare('DELETE FROM interactions WHERE id = ?').run(id)
  }

  // ----------------------------------------------------------------- facts

  listFacts(personId: number): Fact[] {
    const rows = this.db
      .prepare('SELECT id, person_id, content, created_at FROM facts WHERE person_id = ? ORDER BY id')
      .all(personId) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      content: String(r.content),
      created_at: String(r.created_at),
    }))
  }

  createFact(personId: number, content: string): Fact {
    const info = this.db
      .prepare('INSERT INTO facts (person_id, content, created_at) VALUES (?, ?, ?)')
      .run(personId, content, this.now())
    const row = this.db
      .prepare('SELECT id, person_id, content, created_at FROM facts WHERE id = ?')
      .get(this.lastId(info)) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      content: String(row.content),
      created_at: String(row.created_at),
    }
  }

  deleteFact(id: number): void {
    this.db.prepare('DELETE FROM facts WHERE id = ?').run(id)
  }

  // ----------------------------------------------------------------- news

  listNews(personId: number): News[] {
    const rows = this.db
      .prepare(
        'SELECT id, person_id, date, content, created_at FROM news WHERE person_id = ? ORDER BY date DESC, id DESC',
      )
      .all(personId) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      date: String(r.date),
      content: String(r.content),
      created_at: String(r.created_at),
    }))
  }

  createNews(personId: number, input: { date: string; content: string }): News {
    const info = this.db
      .prepare('INSERT INTO news (person_id, date, content, created_at) VALUES (?, ?, ?, ?)')
      .run(personId, input.date, input.content, this.now())
    const row = this.db
      .prepare('SELECT id, person_id, date, content, created_at FROM news WHERE id = ?')
      .get(this.lastId(info)) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      date: String(row.date),
      content: String(row.content),
      created_at: String(row.created_at),
    }
  }

  latestNews(personId: number): News | null {
    const row = this.db
      .prepare(
        'SELECT id, person_id, date, content, created_at FROM news WHERE person_id = ? ORDER BY date DESC, id DESC LIMIT 1',
      )
      .get(personId) as Record<string, unknown> | undefined
    if (!row) return null
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      date: String(row.date),
      content: String(row.content),
      created_at: String(row.created_at),
    }
  }

  deleteNews(id: number): void {
    this.db.prepare('DELETE FROM news WHERE id = ?').run(id)
  }

  // ------------------------------------------------------ important dates

  listDates(personId: number): ImportantDate[] {
    const rows = this.db
      .prepare(
        'SELECT id, person_id, kind, label, year, month, day, created_at FROM important_dates WHERE person_id = ? ORDER BY month, day',
      )
      .all(personId) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      kind: r.kind as ImportantDateKind,
      label: String(r.label),
      year: r.year != null ? Number(r.year) : null,
      month: Number(r.month),
      day: Number(r.day),
      created_at: String(r.created_at),
    }))
  }

  createDate(
    personId: number,
    input: { kind: ImportantDateKind; label: string; year?: number | null; month: number; day: number },
  ): ImportantDate {
    const info = this.db
      .prepare(
        'INSERT INTO important_dates (person_id, kind, label, year, month, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(personId, input.kind, input.label, input.year ?? null, input.month, input.day, this.now())
    const row = this.db
      .prepare(
        'SELECT id, person_id, kind, label, year, month, day, created_at FROM important_dates WHERE id = ?',
      )
      .get(this.lastId(info)) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      kind: row.kind as ImportantDateKind,
      label: String(row.label),
      year: row.year != null ? Number(row.year) : null,
      month: Number(row.month),
      day: Number(row.day),
      created_at: String(row.created_at),
    }
  }

  deleteDate(id: number): void {
    this.db.prepare('DELETE FROM important_dates WHERE id = ?').run(id)
  }

  // -------------------------------------------------------------- reminders

  listReminders(personId?: number): Reminder[] {
    const sql = personId
      ? 'SELECT id, person_id, content, due_date, done, completed_at, created_at FROM reminders WHERE person_id = ? ORDER BY due_date'
      : 'SELECT id, person_id, content, due_date, done, completed_at, created_at FROM reminders ORDER BY due_date'
    const rows = (personId
      ? this.db.prepare(sql).all(personId)
      : this.db.prepare(sql).all()) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      content: String(r.content),
      due_date: String(r.due_date),
      done: Number(r.done) === 1,
      completed_at: r.completed_at ? String(r.completed_at) : null,
      created_at: String(r.created_at),
    }))
  }

  createReminder(
    personId: number,
    input: { content: string; due_date: string },
  ): Reminder {
    const info = this.db
      .prepare(
        'INSERT INTO reminders (person_id, content, due_date, done, created_at) VALUES (?, ?, ?, 0, ?)',
      )
      .run(personId, input.content, input.due_date, this.now())
    return this.listReminders().find((r) => r.id === this.lastId(info))!
  }

  updateReminder(
    id: number,
    input: Partial<{ content: string; due_date: string; done: boolean }>,
  ): Reminder | null {
    const existing = this.db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    if (!existing) return null
    const done = input.done !== undefined ? input.done : Number(existing.done) === 1
    const completed_at = done
      ? Number(existing.done) === 1
        ? existing.completed_at
          ? String(existing.completed_at)
          : null
        : this.now()
      : null
    this.db
      .prepare('UPDATE reminders SET content = ?, due_date = ?, done = ?, completed_at = ? WHERE id = ?')
      .run(
        input.content ?? String(existing.content),
        input.due_date ?? String(existing.due_date),
        done ? 1 : 0,
        completed_at,
        id,
      )
    const row = this.db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      content: String(row.content),
      due_date: String(row.due_date),
      done: Number(row.done) === 1,
      completed_at: row.completed_at ? String(row.completed_at) : null,
      created_at: String(row.created_at),
    }
  }

  deleteReminder(id: number): void {
    this.db.prepare('DELETE FROM reminders WHERE id = ?').run(id)
  }

  // ---------------------------------------------------------------- gifts

  listGifts(personId: number): Gift[] {
    const rows = this.db
      .prepare(
        'SELECT id, person_id, status, name, occasion, date, created_at FROM gifts WHERE person_id = ? ORDER BY id',
      )
      .all(personId) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      status: r.status as GiftStatus,
      name: String(r.name),
      occasion: r.occasion ? String(r.occasion) : null,
      date: r.date ? String(r.date) : null,
      created_at: String(r.created_at),
    }))
  }

  createGift(
    personId: number,
    input: { status: GiftStatus; name: string; occasion?: string | null; date?: string | null },
  ): Gift {
    const info = this.db
      .prepare(
        'INSERT INTO gifts (person_id, status, name, occasion, date, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        personId,
        input.status,
        input.name,
        input.occasion ?? null,
        input.date ?? null,
        this.now(),
      )
    const row = this.db.prepare('SELECT * FROM gifts WHERE id = ?').get(this.lastId(info)) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      status: row.status as GiftStatus,
      name: String(row.name),
      occasion: row.occasion ? String(row.occasion) : null,
      date: row.date ? String(row.date) : null,
      created_at: String(row.created_at),
    }
  }

  updateGift(
    id: number,
    input: Partial<{ status: GiftStatus; name: string; occasion: string | null; date: string | null }>,
  ): Gift | null {
    const existing = this.db.prepare('SELECT * FROM gifts WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    if (!existing) return null
    const pick = <T,>(v: T | undefined, fallback: T): T => (v === undefined ? fallback : v)
    this.db
      .prepare('UPDATE gifts SET status = ?, name = ?, occasion = ?, date = ? WHERE id = ?')
      .run(
        input.status ?? String(existing.status),
        input.name ?? String(existing.name),
        pick(input.occasion, existing.occasion as string | null),
        pick(input.date, existing.date as string | null),
        id,
      )
    const row = this.db.prepare('SELECT * FROM gifts WHERE id = ?').get(id) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_id: Number(row.person_id),
      status: row.status as GiftStatus,
      name: String(row.name),
      occasion: row.occasion ? String(row.occasion) : null,
      date: row.date ? String(row.date) : null,
      created_at: String(row.created_at),
    }
  }

  deleteGift(id: number): void {
    this.db.prepare('DELETE FROM gifts WHERE id = ?').run(id)
  }

  // ----------------------------------------------------------- connections

  listConnections(personId: number): ConnectionRow[] {
    const rows = this.db
      .prepare(
        `SELECT c.id, c.person_a_id, c.person_b_id, c.label, c.created_at,
                CASE WHEN c.person_a_id = ? THEN pb.first_name ELSE pa.first_name END AS other_first,
                CASE WHEN c.person_a_id = ? THEN pb.last_name ELSE pa.last_name END AS other_last,
                CASE WHEN c.person_a_id = ? THEN pb.photo ELSE pa.photo END AS other_photo
         FROM connections c
         JOIN people pa ON pa.id = c.person_a_id
         JOIN people pb ON pb.id = c.person_b_id
         WHERE c.person_a_id = ? OR c.person_b_id = ?
         ORDER BY c.id`,
      )
      .all(personId, personId, personId, personId, personId) as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_a_id: Number(r.person_a_id),
      person_b_id: Number(r.person_b_id),
      label: String(r.label),
      created_at: String(r.created_at),
      other_first: String(r.other_first),
      other_last: String(r.other_last),
      other_photo: r.other_photo ? String(r.other_photo) : null,
    }))
  }

  createConnection(a: number, b: number, label: string): Connection {
    const info = this.db
      .prepare(
        'INSERT INTO connections (person_a_id, person_b_id, label, created_at) VALUES (?, ?, ?, ?)',
      )
      .run(a, b, label, this.now())
    const row = this.db.prepare('SELECT * FROM connections WHERE id = ?').get(this.lastId(info)) as Record<string, unknown>
    return {
      id: Number(row.id),
      person_a_id: Number(row.person_a_id),
      person_b_id: Number(row.person_b_id),
      label: String(row.label),
      created_at: String(row.created_at),
    }
  }

  deleteConnection(id: number): void {
    this.db.prepare('DELETE FROM connections WHERE id = ?').run(id)
  }

  // -------------------------------------------------------------- enriched

  enrichPerson(person: Person, today = new Date()): PersonWithMeta {
    const lastContacted = this.lastContacted(person.id)
    const latest = this.latestNews(person.id)
    const status: CheckInStatus | null = computeStatus({
      circle: person.circle,
      cadenceOverride: person.cadence_override,
      snoozeUntil: person.snooze_until,
      lastContacted,
      today,
    })
    const dover = daysOverdue({
      circle: person.circle,
      cadenceOverride: person.cadence_override,
      snoozeUntil: person.snooze_until,
      lastContacted,
      today,
    })
    const next = upcomingDates(this.listDates(person.id), today, 365)[0] ?? null
    return {
      ...person,
      last_contacted: lastContacted,
      latest_news: latest?.content ?? null,
      latest_news_date: latest?.date ?? null,
      status,
      days_overdue: dover === -Infinity ? -1 : Math.max(0, dover),
      next_date: next,
    }
  }

  listPeopleWithMeta(today = new Date()): PersonWithMeta[] {
    return this.listPeople().map((p) => this.enrichPerson(p, today))
  }

  // --------------------------------------------------------------- timeline

  timeline(
    opts: { personId?: number; type?: string } = {},
  ): TimelineEvent[] {
    const personId = opts.personId
    const events: TimelineEvent[] = []
    const people = this.listPeople()
    const byId = new Map(people.map((p) => [p.id, p]))

    const interactions = personId
      ? this.listInteractions(personId)
      : people.flatMap((p) => this.listInteractions(p.id))
    for (const i of interactions) {
      const p = byId.get(i.person_id)
      if (!p) continue
      events.push({
        id: `interaction-${i.id}`,
        type: 'interaction',
        date: i.date,
        person_id: i.person_id,
        person_name: `${p.first_name} ${p.last_name}`.trim(),
        person_photo: p.photo,
        text: i.notes ?? '',
        sublabel: i.type,
      })
    }

    const news = personId
      ? this.listNews(personId)
      : people.flatMap((p) => this.listNews(p.id))
    for (const n of news) {
      const p = byId.get(n.person_id)
      if (!p) continue
      events.push({
        id: `news-${n.id}`,
        type: 'news',
        date: n.date,
        person_id: n.person_id,
        person_name: `${p.first_name} ${p.last_name}`.trim(),
        person_photo: p.photo,
        text: n.content,
        sublabel: 'news',
      })
    }

    const reminders = this.listReminders(personId)
    for (const r of reminders) {
      if (!r.done) continue
      const p = byId.get(r.person_id)
      if (!p) continue
      events.push({
        id: `reminder-${r.id}`,
        type: 'reminder',
        date: r.completed_at?.slice(0, 10) ?? r.due_date,
        person_id: r.person_id,
        person_name: `${p.first_name} ${p.last_name}`.trim(),
        person_photo: p.photo,
        text: r.content,
        sublabel: 'reminder completed',
      })
    }

    const typeMap: Record<string, TimelineEvent['type']> = {
      interaction: 'interaction',
      news: 'news',
      reminder: 'reminder',
      call: 'interaction',
      message: 'interaction',
      email: 'interaction',
      meetup: 'interaction',
    }
    const filtered = opts.type
      ? events.filter((e) => typeMap[opts.type!] === e.type)
      : events
    filtered.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    return filtered
  }

  upcomingForPerson(
    personId: number,
    today = new Date(),
    horizon = 365,
  ): UpcomingDateInfo[] {
    return upcomingDates(this.listDates(personId), today, horizon)
  }

  allDates(): ImportantDate[] {
    const rows = this.db
      .prepare(
        'SELECT id, person_id, kind, label, year, month, day, created_at FROM important_dates',
      )
      .all() as Record<string, unknown>[]
    return rows.map((r) => ({
      id: Number(r.id),
      person_id: Number(r.person_id),
      kind: r.kind as ImportantDateKind,
      label: String(r.label),
      year: r.year != null ? Number(r.year) : null,
      month: Number(r.month),
      day: Number(r.day),
      created_at: String(r.created_at),
    }))
  }

  // -------------------------------------------------------------- imports

  importPeople(people: PersonInput[]): Person[] {
    const created: Person[] = []
    for (const p of people) {
      created.push(this.createPerson(p))
    }
    return created
  }

  get circles(): Circle[] {
    return CIRCLES
  }
}
