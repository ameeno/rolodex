// Enrichment: turn raw DB rows into the API shapes the client renders,
// computing derived fields (check-in status, last contacted, latest news,
// connection views) from the pure shared logic.

import type { DatabaseSync } from 'node:sqlite';
import { checkinStatus, reverseConnectionLabel } from '../shared/logic';
import type {
  ConnectionLabel,
  ConnectionView,
  PersonDetail,
  PersonSummary,
  TimelineItem,
} from '../shared/types';
import {
  getPersonRow,
  lastContactedForPeople,
  latestNewsForPeople,
  listConnectionsForPerson,
  listFactsByPerson,
  listGiftsByPerson,
  listImportantDatesByPerson,
  listInteractionsByPerson,
  listNewsByPerson,
  listPeopleRows,
  listRemindersByPerson,
  tagsForPeople,
  tagsForPerson,
  type PersonFilters,
  type PersonRow,
} from './repo';

export function photoUrlOf(id: string, hasPhoto: boolean): string | null {
  return hasPhoto ? `/api/people/${id}/photo` : null;
}

export function personSummaryFromRow(
  row: PersonRow,
  tags: string[],
  lastContacted: string | null,
  latestNews: { id: string; text: string; date: string } | null,
): PersonSummary {
  const hasPhoto = row.has_photo === 1;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    jobTitle: row.job_title,
    company: row.company,
    city: row.city,
    timezone: row.timezone,
    metWhere: row.met_where,
    metWhen: row.met_when,
    notes: row.notes,
    tags,
    hasPhoto,
    photoUrl: photoUrlOf(row.id, hasPhoto),
    circle: row.circle,
    cadenceOverrideDays: row.cadence_override_days,
    checkinsEnabled: row.checkins_enabled === 1,
    snoozeUntil: row.snooze_until,
    lastContacted,
    latestNews,
    checkinStatus: checkinStatus({
      circle: row.circle,
      cadenceOverrideDays: row.cadence_override_days,
      checkinsEnabled: row.checkins_enabled === 1,
      snoozeUntil: row.snooze_until,
      lastContacted,
    }),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPersonSummaries(db: DatabaseSync, filters: PersonFilters = {}): PersonSummary[] {
  const rows = listPeopleRows(db, filters);
  const ids = rows.map((r) => r.id);
  const tags = tagsForPeople(db, ids);
  const lc = lastContactedForPeople(db, ids);
  const news = latestNewsForPeople(db, ids);
  return rows.map((r) =>
    personSummaryFromRow(r, tags.get(r.id) ?? [], lc.get(r.id) ?? null, news.get(r.id) ?? null),
  );
}

export function getPersonDetail(db: DatabaseSync, id: string): PersonDetail | null {
  const row = getPersonRow(db, id);
  if (!row) return null;
  const hasPhoto = row.has_photo === 1;
  const summary = personSummaryFromRow(
    row,
    tagsForPerson(db, id),
    lastContactedForPeople(db, [id]).get(id) ?? null,
    latestNewsForPeople(db, [id]).get(id) ?? null,
  );
  return {
    ...summary,
    hasPhoto,
    photoUrl: photoUrlOf(id, hasPhoto),
    interactions: listInteractionsByPerson(db, id),
    importantDates: listImportantDatesByPerson(db, id),
    facts: listFactsByPerson(db, id),
    news: listNewsByPerson(db, id),
    reminders: listRemindersByPerson(db, id).map((r) => ({ ...r, done: r.done === 1 })),
    gifts: listGiftsByPerson(db, id),
    connections: buildConnectionViews(db, id),
  };
}

export function buildConnectionViews(db: DatabaseSync, personId: string): ConnectionView[] {
  const connections = listConnectionsForPerson(db, personId);
  const views: ConnectionView[] = [];
  for (const c of connections) {
    const weAreA = c.person_a === personId;
    const otherId = weAreA ? c.person_b : c.person_a;
    const other = getPersonRow(db, otherId);
    if (!other) continue;
    const otherHasPhoto = other.has_photo === 1;
    const relation = weAreA ? reverseConnectionLabel(c.label) : c.label;
    views.push({
      id: c.id,
      otherPersonId: otherId,
      otherName: other.name,
      otherPhotoUrl: photoUrlOf(otherId, otherHasPhoto),
      otherHasPhoto,
      relation: relation as ConnectionLabel,
      label: c.label,
      reverse: !weAreA,
    });
  }
  views.sort((a, b) => a.otherName.localeCompare(b.otherName));
  return views;
}

export function buildTimelineItems(db: DatabaseSync, rawItems: any[]): TimelineItem[] {
  const ids = Array.from(new Set(rawItems.map((i) => i.personId)));
  const people = new Map<string, PersonRow>();
  for (const id of ids) {
    const p = getPersonRow(db, id);
    if (p) people.set(id, p);
  }
  return rawItems
    .map((i): TimelineItem | null => {
      const p = people.get(i.personId);
      if (!p) return null;
      const hasPhoto = p.has_photo === 1;
      return {
        id: i.id,
        kind: i.kind,
        personId: i.personId,
        personName: p.name,
        personPhotoUrl: photoUrlOf(p.id, hasPhoto),
        personHasPhoto: hasPhoto,
        date: i.date,
        type: i.type,
        text: i.text ?? '',
        notes: i.notes ?? null,
        createdAt: i.createdAt,
      };
    })
    .filter((x): x is TimelineItem => x !== null)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
      return 0;
    });
}
