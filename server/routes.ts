// REST API routes. All data access goes through the repository + enrichment
// layers, so the routes stay thin.

import { Router, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { addDaysISO, daysBetweenISO, nextOccurrence, todayISO } from '../shared/logic';
import { buildImportPreview } from '../shared/import';
import type { Circle, ConnectionLabel, GiftStatus, InteractionType, ImportantDateType } from '../shared/types';
import {
  clearPhoto,
  countPeople,
  createConnection,
  createFact,
  createGift,
  createImportantDate,
  createInteraction,
  createNews,
  createPerson,
  createReminder,
  deleteConnection,
  deleteFact,
  deleteGift,
  deleteImportantDate,
  deleteInteraction,
  deleteNews,
  deletePerson,
  deleteReminder,
  deleteTag,
  getPersonRow,
  getPhoto,
  getReminder,
  getTagColors,
  getTimelineRows,
  listAllTags,
  listGiftsByPerson,
  listTrash,
  nextRepeatDue,
  putInTrash,
  removeFromTrash,
  renameTag,
  restorePerson,
  setPhoto,
  setTagColor,
  snapshotPerson,
  updateFact,
  updateGift,
  updateImportantDate,
  updateInteraction,
  updateNews,
  updatePerson,
  updateReminder,
  type PhotoPayload,
} from './repo';
import {
  buildTimelineItems,
  getPersonDetail,
  listPersonSummaries,
} from './enrich';
import { seedIfEmpty } from './seed';

const CIRCLES: Circle[] = ['inner', 'close', 'wider', 'distant'];
const INTERACTION_TYPES: InteractionType[] = ['call', 'message', 'email', 'meetup', 'other'];
const DATE_TYPES: ImportantDateType[] = ['birthday', 'anniversary', 'work_anniversary', 'child_birthday', 'other'];
const GIFT_STATUSES: GiftStatus[] = ['idea', 'given', 'received'];
const CONNECTION_LABELS: ConnectionLabel[] = ['partner', 'parent', 'child', 'sibling', 'colleague', 'introduced'];

export function decodeDataUrl(dataUrl: string): PhotoPayload | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl);
  if (!m) return null;
  try {
    const buffer = Buffer.from(m[2], 'base64');
    if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) return null;
    return { buffer, mime: m[1] || 'image/jpeg' };
  } catch {
    return null;
  }
}

function parsePersonBody(body: any) {
  const out: any = {};
  if ('name' in body) out.name = String(body.name ?? '').trim();
  if ('email' in body) out.email = body.email ? String(body.email).trim() : null;
  if ('phone' in body) out.phone = body.phone ? String(body.phone).trim() : null;
  if ('jobTitle' in body) out.jobTitle = body.jobTitle ? String(body.jobTitle).trim() : null;
  if ('company' in body) out.company = body.company ? String(body.company).trim() : null;
  if ('city' in body) out.city = body.city ? String(body.city).trim() : null;
  if ('timezone' in body) out.timezone = body.timezone ? String(body.timezone).trim() : null;
  if ('circle' in body) out.circle = CIRCLES.includes(body.circle) ? body.circle : undefined;
  if ('cadenceOverrideDays' in body) out.cadenceOverrideDays = body.cadenceOverrideDays == null ? null : Number(body.cadenceOverrideDays);
  if ('checkinsEnabled' in body) out.checkinsEnabled = Boolean(body.checkinsEnabled);
  if ('snoozeUntil' in body) out.snoozeUntil = body.snoozeUntil ? String(body.snoozeUntil) : null;
  if ('metWhere' in body) out.metWhere = body.metWhere ? String(body.metWhere).trim() : null;
  if ('metWhen' in body) out.metWhen = body.metWhen ? String(body.metWhen).trim() : null;
  if ('notes' in body) out.notes = body.notes ? String(body.notes) : null;
  if ('tags' in body) out.tags = Array.isArray(body.tags) ? body.tags.map((t: any) => String(t).trim()).filter(Boolean) : undefined;
  return out;
}

export function createApiRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, people: countPeople(db) });
  });

  // ---- People ----

  router.get('/people', (req, res) => {
    const { search, circle, tag, deep } = req.query as { search?: string; circle?: string; tag?: string; deep?: string };
    const people = listPersonSummaries(db, {
      search: search ? String(search) : undefined,
      circle: CIRCLES.includes(circle as Circle) ? (circle as Circle) : undefined,
      tag: tag ? String(tag) : undefined,
      deep: deep === '1',
    });
    res.json(people);
  });

  router.get('/people/:id', (req, res) => {
    const detail = getPersonDetail(db, req.params.id);
    if (!detail) return res.status(404).json({ error: 'Person not found' });
    res.json(detail);
  });

  router.post('/people', (req, res) => {
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    if (!name) return res.status(400).json({ error: 'name is required' });
    const input = parsePersonBody(body);
    const photo = body.photo ? decodeDataUrl(body.photo) : null;
    const row = createPerson(db, { ...input, name }, photo);
    res.status(201).json(getPersonDetail(db, row.id));
  });

  router.put('/people/:id', (req, res) => {
    const existing = getPersonRow(db, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Person not found' });
    const input = parsePersonBody(req.body ?? {});
    if ('name' in input && !input.name) return res.status(400).json({ error: 'name cannot be empty' });
    let photo: PhotoPayload | 'keep' | 'clear' = 'keep';
    if (req.body?.photo === null) photo = 'clear';
    else if (req.body?.photo) {
      const decoded = decodeDataUrl(req.body.photo);
      if (decoded) photo = decoded;
    }
    const row = updatePerson(db, req.params.id, input, photo);
    res.json(getPersonDetail(db, row!.id));
  });

  router.delete('/people/:id', (req, res) => {
    const snapshot = snapshotPerson(db, req.params.id);
    if (!snapshot) return res.status(404).json({ error: 'Person not found' });
    putInTrash(db, req.params.id, 'person', snapshot);
    deletePerson(db, req.params.id);
    const trash = listTrash(db)[0];
    res.json({ ok: true, trashId: trash?.id ?? null });
  });

  router.get('/people/:id/photo', (req, res) => {
    const { buffer, mime } = getPhoto(db, req.params.id);
    if (!buffer) return res.status(404).end();
    res.setHeader('Content-Type', mime || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(Buffer.from(buffer));
  });

  router.get('/tags', (_req, res) => {
    res.json(listAllTags(db));
  });

  router.get('/tags/meta', (_req, res) => {
    const rows = db.prepare('SELECT tag, COUNT(*) AS c FROM tags GROUP BY tag ORDER BY tag COLLATE NOCASE').all() as any[];
    const counts: Record<string, number> = {};
    for (const r of rows) counts[r.tag] = Number(r.c);
    res.json({ tags: listAllTags(db), colors: getTagColors(db), counts });
  });

  router.put('/tags/:tag', (req, res) => {
    const { rename, color } = req.body ?? {};
    let renamedTo: string | null = null;
    if (typeof rename === 'string' && rename.trim()) {
      renamedTo = rename.trim();
      renameTag(db, req.params.tag, renamedTo);
    }
    if ('color' in req.body) setTagColor(db, renamedTo ?? req.params.tag, color ? String(color) : null);
    res.json({ ok: true, renamedTo });
  });

  router.delete('/tags/:tag', (req, res) => {
    deleteTag(db, req.params.tag);
    res.json({ ok: true });
  });

  // ---- Interactions ----

  router.post('/people/:id/interactions', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    const { type, date, notes } = req.body ?? {};
    if (!INTERACTION_TYPES.includes(type)) return res.status(400).json({ error: 'invalid type' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return res.status(400).json({ error: 'invalid date' });
    const item = createInteraction(db, req.params.id, type, String(date), notes ? String(notes) : null);
    res.status(201).json(item);
  });

  router.get('/people/:id/interactions', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    res.json(getPersonDetail(db, req.params.id)!.interactions);
  });

  router.put('/interactions/:id', (req, res) => {
    const { type, date, notes } = req.body ?? {};
    const input: any = {};
    if ('type' in req.body) {
      if (!INTERACTION_TYPES.includes(type)) return res.status(400).json({ error: 'invalid type' });
      input.type = type;
    }
    if ('date' in req.body) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return res.status(400).json({ error: 'invalid date' });
      input.date = String(date);
    }
    if ('notes' in req.body) input.notes = notes ? String(notes) : null;
    const item = updateInteraction(db, req.params.id, input);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  });

  router.delete('/interactions/:id', (req, res) => {
    if (!deleteInteraction(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- Important dates ----

  router.post('/people/:id/dates', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    const { type, label, month, day, year } = req.body ?? {};
    if (!DATE_TYPES.includes(type)) return res.status(400).json({ error: 'invalid type' });
    const m = Number(month);
    const d = Number(day);
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(d) || d < 1 || d > 31) {
      return res.status(400).json({ error: 'invalid month/day' });
    }
    const item = createImportantDate(db, req.params.id, {
      type,
      label: label ? String(label) : null,
      month: m,
      day: d,
      year: year == null || year === '' ? null : Number(year),
    });
    res.status(201).json(item);
  });

  router.put('/dates/:id', (req, res) => {
    const { type, label, month, day, year } = req.body ?? {};
    const input: any = {};
    if (type && DATE_TYPES.includes(type)) input.type = type;
    if ('label' in req.body) input.label = label ? String(label) : null;
    if ('month' in req.body) {
      const m = Number(month);
      if (!Number.isInteger(m) || m < 1 || m > 12) return res.status(400).json({ error: 'invalid month' });
      input.month = m;
    }
    if ('day' in req.body) {
      const d = Number(day);
      if (!Number.isInteger(d) || d < 1 || d > 31) return res.status(400).json({ error: 'invalid day' });
      input.day = d;
    }
    if ('year' in req.body) input.year = year == null || year === '' ? null : Number(year);
    const item = updateImportantDate(db, req.params.id, input);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  });

  router.delete('/dates/:id', (req, res) => {
    if (!deleteImportantDate(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- Facts ----

  router.post('/people/:id/facts', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    const text = String(req.body?.text ?? '').trim();
    if (!text) return res.status(400).json({ error: 'text is required' });
    res.status(201).json(createFact(db, req.params.id, text));
  });

  router.put('/facts/:id', (req, res) => {
    const text = String(req.body?.text ?? '').trim();
    if (!text) return res.status(400).json({ error: 'text is required' });
    const item = updateFact(db, req.params.id, text);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  });

  router.delete('/facts/:id', (req, res) => {
    if (!deleteFact(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- News ----

  router.post('/people/:id/news', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    const text = String(req.body?.text ?? '').trim();
    if (!text) return res.status(400).json({ error: 'text is required' });
    const date = String(req.body?.date ?? todayISO());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'invalid date' });
    res.status(201).json(createNews(db, req.params.id, text, date));
  });

  router.put('/news/:id', (req, res) => {
    const input: any = {};
    if ('text' in req.body) {
      const text = String(req.body.text ?? '').trim();
      if (!text) return res.status(400).json({ error: 'text is required' });
      input.text = text;
    }
    if ('date' in req.body) {
      const date = String(req.body.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'invalid date' });
      input.date = date;
    }
    const item = updateNews(db, req.params.id, input);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  });

  router.delete('/news/:id', (req, res) => {
    if (!deleteNews(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- Reminders ----

  router.post('/people/:id/reminders', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    const text = String(req.body?.text ?? '').trim();
    if (!text) return res.status(400).json({ error: 'text is required' });
    const dueDate = String(req.body?.dueDate ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return res.status(400).json({ error: 'invalid dueDate' });
    const repeat = ['none', 'weekly', 'monthly', 'yearly'].includes(req.body?.repeat) ? req.body.repeat : 'none';
    const reminder = createReminder(db, req.params.id, text, dueDate, repeat);
    res.status(201).json({ ...reminder, done: reminder.done === 1 });
  });

  router.put('/reminders/:id', (req, res) => {
    const input: any = {};
    if ('text' in req.body) input.text = String(req.body.text ?? '').trim() || undefined;
    if ('dueDate' in req.body) input.dueDate = String(req.body.dueDate);
    if ('repeat' in req.body) {
      if (!['none', 'weekly', 'monthly', 'yearly'].includes(req.body.repeat)) {
        return res.status(400).json({ error: 'invalid repeat' });
      }
      input.repeat = req.body.repeat;
    }
    if ('done' in req.body) input.done = Boolean(req.body.done);
    const existing = getReminder(db, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const item = updateReminder(db, req.params.id, input);
    // Completing a repeating reminder schedules the next occurrence automatically.
    let next: any = null;
    if (input.done && (existing.repeat ?? 'none') !== 'none') {
      next = createReminder(db, existing.personId, existing.text, nextRepeatDue(existing.dueDate, existing.repeat), existing.repeat);
    }
    res.json({ ...item, done: item.done === 1, next });
  });

  router.delete('/reminders/:id', (req, res) => {
    if (!deleteReminder(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- Gifts ----

  router.post('/people/:id/gifts', (req, res) => {
    const person = getPersonRow(db, req.params.id);
    if (!person) return res.status(404).json({ error: 'Person not found' });
    const { status, description, occasion, date } = req.body ?? {};
    if (!GIFT_STATUSES.includes(status)) return res.status(400).json({ error: 'invalid status' });
    const desc = String(description ?? '').trim();
    if (!desc) return res.status(400).json({ error: 'description is required' });
    res.status(201).json(createGift(db, req.params.id, {
      status,
      description: desc,
      occasion: occasion ? String(occasion) : null,
      date: date ? String(date) : null,
    }));
  });

  router.put('/gifts/:id', (req, res) => {
    const input: any = {};
    if ('status' in req.body && GIFT_STATUSES.includes(req.body.status)) input.status = req.body.status;
    if ('description' in req.body) input.description = String(req.body.description ?? '').trim();
    if ('occasion' in req.body) input.occasion = req.body.occasion ? String(req.body.occasion) : null;
    if ('date' in req.body) input.date = req.body.date ? String(req.body.date) : null;
    const item = updateGift(db, req.params.id, input);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  });

  router.delete('/gifts/:id', (req, res) => {
    if (!deleteGift(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- Connections ----

  router.post('/connections', (req, res) => {
    const { personA, personB, label } = req.body ?? {};
    if (!personA || !personB) return res.status(400).json({ error: 'personA and personB required' });
    if (!CONNECTION_LABELS.includes(label)) return res.status(400).json({ error: 'invalid label' });
    if (!getPersonRow(db, personA) || !getPersonRow(db, personB)) return res.status(404).json({ error: 'Person not found' });
    const conn = createConnection(db, personA, personB, label);
    if (!conn) return res.status(400).json({ error: 'Cannot connect a person to themselves' });
    res.status(201).json(conn);
  });

  router.delete('/connections/:id', (req, res) => {
    if (!deleteConnection(db, req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  });

  // ---- Trash (undo) ----

  router.get('/trash', (_req, res) => {
    res.json(listTrash(db));
  });

  router.post('/trash/:id/restore', (req, res) => {
    const row = restorePerson(db, req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(getPersonDetail(db, row.id));
  });

  router.delete('/trash/:id', (req, res) => {
    removeFromTrash(db, req.params.id);
    res.json({ ok: true });
  });

  // ---- Calendar ----

  router.get('/calendar', (_req, res) => {
    const today = todayISO();
    const people = listPersonSummaries(db, {});
    const result = people.map((p) => {
      const detail = getPersonDetail(db, p.id);
      return {
        person: p,
        dates: (detail?.importantDates ?? []).map((d) => ({
          ...d,
          occurrence: nextOccurrence(d.month, d.day, d.year, today),
        })),
      };
    });
    res.json(result);
  });

  // ---- Timeline ----

  router.get('/timeline', (req, res) => {
    const { personId, kind } = req.query as { personId?: string; kind?: string };
    const raw = getTimelineRows(db, {
      personId: personId ? String(personId) : undefined,
      kind: ['interaction', 'news', 'reminder'].includes(kind!) ? kind : undefined,
    });
    res.json(buildTimelineItems(db, raw));
  });

  // ---- Today ----

  router.get('/today', (_req, res) => {
    const today = todayISO();
    const people = listPersonSummaries(db, {});

    const whoToContact = people
      .filter((p) => p.checkinStatus === 'overdue' || p.checkinStatus === 'due_soon')
      .map((p) => ({
        ...p,
        daysOverdue:
          p.lastContacted && p.checkinStatus === 'overdue'
            ? daysBetweenISO(p.lastContacted!, today) -
              (p.cadenceOverrideDays ?? (p.circle === 'inner' ? 30 : p.circle === 'close' ? 90 : p.circle === 'wider' ? 180 : 365))
            : null,
      }))
      .sort((a, b) => {
        // overdue before due soon; then most overdue first
        if (a.checkinStatus !== b.checkinStatus) return a.checkinStatus === 'overdue' ? -1 : 1;
        return (b.daysOverdue ?? 0) - (a.daysOverdue ?? 0);
      });

    const upcomingDates: any[] = [];
    for (const p of people) {
      const detail = getPersonDetail(db, p.id);
      if (!detail) continue;
      for (const d of detail.importantDates) {
        const occ = nextOccurrence(d.month, d.day, d.year, today);
        const inDays = daysBetweenISO(today, occ.date);
        if (inDays >= 0 && inDays <= 30) {
          upcomingDates.push({
            person: p,
            dateId: d.id,
            dateType: d.type,
            label: d.label,
            month: d.month,
            day: d.day,
            year: d.year,
            occurrence: occ,
            inDays,
          });
        }
      }
    }
    upcomingDates.sort((a, b) => a.inDays - b.inDays);

    const reminderRows = db.prepare(
      `SELECT id, person_id AS personId, text, due_date AS dueDate, done, created_at AS createdAt
       FROM reminders WHERE done = 0 AND due_date <= ? ORDER BY due_date ASC`,
    ).all(addDaysISO(today, 7)) as any[];
    const reminderPeople = new Map(people.map((p) => [p.id, p]));
    const dueReminders = reminderRows
      .map((r) => ({ ...r, done: r.done === 1, person: reminderPeople.get(r.personId) ?? null }))
      .filter((r) => r.person);

    const rawActivity = getTimelineRows(db, {});
    const activity = buildTimelineItems(db, rawActivity).slice(0, 20);

    // Interactions per month (last 6 months)
    const interactionsPerMonth: { month: string; key: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today + 'T00:00:00Z');
      d.setUTCMonth(d.getUTCMonth() - i);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
      interactionsPerMonth.push({ month: label, key, count: 0 });
    }
    const allInteractions = db.prepare('SELECT date FROM interactions').all() as any[];
    for (const r of allInteractions) {
      const key = (r.date as string).slice(0, 7);
      const bucket = interactionsPerMonth.find((b) => b.key === key);
      if (bucket) bucket.count += 1;
    }

    const peoplePerCircle = CIRCLES.map((circle) => ({
      circle,
      total: people.filter((p) => p.circle === circle).length,
      overdue: people.filter((p) => p.circle === circle && p.checkinStatus === 'overdue').length,
    }));

    res.json({ whoToContact, upcomingDates, dueReminders, activity, charts: { interactionsPerMonth, peoplePerCircle } });
  });

  // ---- Import ----

  router.post('/import/preview', (req, res) => {
    const { fileName, content, mapping } = req.body ?? {};
    if (!fileName || typeof content !== 'string') return res.status(400).json({ error: 'fileName and content required' });
    const existing = listPersonSummaries(db, {}).map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      phone: p.phone,
    }));
    const preview = buildImportPreview(String(fileName), content, existing, mapping);
    res.json(preview);
  });

  router.post('/import', (req, res) => {
    const { fileName, content, mapping, skipDuplicates = true } = req.body ?? {};
    if (!fileName || typeof content !== 'string') return res.status(400).json({ error: 'fileName and content required' });
    const existing = listPersonSummaries(db, {}).map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      phone: p.phone,
    }));
    const preview = buildImportPreview(String(fileName), content, existing, mapping);
    const created: any[] = [];
    let skipped = 0;
    for (const draft of preview.drafts) {
      if (draft.status === 'duplicate' && skipDuplicates) {
        skipped += 1;
        continue;
      }
      if (!draft.name) continue;
      const row = createPerson(
        db,
        {
          name: draft.name,
          email: draft.email,
          phone: draft.phone,
          company: draft.company,
          jobTitle: draft.jobTitle,
          city: draft.city,
          notes: draft.notes,
          tags: draft.tags,
          circle: 'close',
        },
        draft.photoDataUrl ? decodeDataUrl(draft.photoDataUrl) : null,
      );
      if (draft.birthday) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(draft.birthday);
        const m2 = /^(\d{2})-(\d{2})$/.exec(draft.birthday);
        if (m) {
          createImportantDate(db, row.id, {
            type: 'birthday',
            month: Number(m[2]),
            day: Number(m[3]),
            year: Number(m[1]),
          });
        } else if (m2) {
          createImportantDate(db, row.id, {
            type: 'birthday',
            month: Number(m2[1]),
            day: Number(m2[2]),
            year: null,
          });
        }
      }
      created.push(getPersonDetail(db, row.id));
    }
    res.status(201).json({ created, skipped, total: preview.drafts.length });
  });

  return router;
}

export { seedIfEmpty };
