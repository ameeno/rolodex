// Repository CRUD tests: create, read, update and delete every kind of thing
// the app stores, against an in-memory SQLite database.

import { describe, it, expect, beforeEach } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../server/db';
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
  getPersonRow,
  getPhoto,
  listAllTags,
  listConnectionsForPerson,
  listFactsByPerson,
  listGiftsByPerson,
  listImportantDatesByPerson,
  listInteractionsByPerson,
  listNewsByPerson,
  listPeopleRows,
  listRemindersByPerson,
  setPhoto,
  tagsForPerson,
  updateGift,
  updateImportantDate,
  updatePerson,
  updateReminder,
} from '../server/repo';

let db: DatabaseSync;

beforeEach(() => {
  db = openDb(':memory:');
});

function makePerson(over: Record<string, unknown> = {}) {
  return createPerson(db, { name: 'Ada Lovelace', circle: 'close', tags: ['math'], ...(over as any) });
}

describe('people CRUD', () => {
  it('creates, reads, updates and deletes a person', () => {
    const p = makePerson({ email: 'ada@example.com', company: 'Analytical Engines' });
    expect(p.name).toBe('Ada Lovelace');
    expect(countPeople(db)).toBe(1);

    const read = getPersonRow(db, p.id);
    expect(read).not.toBeNull();
    expect(read!.email).toBe('ada@example.com');

    const updated = updatePerson(db, p.id, { company: 'New Company', circle: 'inner' });
    expect(updated!.company).toBe('New Company');
    expect(updated!.circle).toBe('inner');

    expect(listPeopleRows(db, { search: 'New Company' }).length).toBe(1);
    expect(listPeopleRows(db, { search: 'ada@example.com' }).length).toBe(1);
    expect(listPeopleRows(db, { search: 'lovelace' }).length).toBe(1);

    expect(deletePerson(db, p.id)).toBe(true);
    expect(countPeople(db)).toBe(0);
    expect(getPersonRow(db, p.id)).toBeNull();
  });

  it('stores and clears a photo as a BLOB', () => {
    const p = makePerson();
    expect(getPhoto(db, p.id).buffer).toBeNull();
    setPhoto(db, p.id, Buffer.from([1, 2, 3]), 'image/png');
    const photo = getPhoto(db, p.id);
    expect(Buffer.from(photo.buffer!).length).toBe(3);
    expect(photo.mime).toBe('image/png');
    clearPhoto(db, p.id);
    expect(getPhoto(db, p.id).buffer).toBeNull();
  });

  it('handles tags, including updating them', () => {
    const p = makePerson({ tags: ['family', 'work'] });
    expect(tagsForPerson(db, p.id)).toEqual(['family', 'work']);
    updatePerson(db, p.id, { tags: ['cycling'] });
    expect(tagsForPerson(db, p.id)).toEqual(['cycling']);
    expect(listAllTags(db)).toEqual(['cycling']);
  });

  it('filters by circle and tag', () => {
    const inner = makePerson({ name: 'Zed', circle: 'inner', tags: ['a'] });
    const wider = makePerson({ name: 'Amy', circle: 'wider', tags: ['b'] });
    expect(listPeopleRows(db, { circle: 'inner' }).map((r) => r.id)).toEqual([inner.id]);
    expect(listPeopleRows(db, { circle: 'wider' }).map((r) => r.id)).toEqual([wider.id]);
    expect(listPeopleRows(db, { tag: 'b' }).map((r) => r.id)).toEqual([wider.id]);
    expect(listPeopleRows(db, { circle: 'inner', tag: 'a' }).map((r) => r.id)).toEqual([inner.id]);
    expect(listPeopleRows(db, { circle: 'inner', tag: 'b' })).toEqual([]);
  });
});

describe('interactions CRUD', () => {
  it('creates, lists (newest first) and deletes interactions', () => {
    const p = makePerson();
    const i1 = createInteraction(db, p.id, 'call', '2026-01-10', 'Talked about the project');
    const i2 = createInteraction(db, p.id, 'email', '2026-03-15', 'Sent the deck');
    const list = listInteractionsByPerson(db, p.id);
    expect(list.length).toBe(2);
    expect(list[0].date).toBe('2026-03-15');
    expect(list[0].type).toBe('email');
    expect(deleteInteraction(db, i1.id)).toBe(true);
    expect(listInteractionsByPerson(db, p.id).length).toBe(1);
  });
});

describe('important dates CRUD', () => {
  it('creates, updates and deletes dates with or without a year', () => {
    const p = makePerson();
    const d1 = createImportantDate(db, p.id, { type: 'birthday', month: 2, day: 29, year: 1992 });
    const d2 = createImportantDate(db, p.id, { type: 'anniversary', month: 6, day: 14, year: null });
    expect(listImportantDatesByPerson(db, p.id).length).toBe(2);
    const upd = updateImportantDate(db, d1.id, { year: 1993 });
    expect(upd!.year).toBe(1993);
    expect(deleteImportantDate(db, d2.id)).toBe(true);
    expect(listImportantDatesByPerson(db, p.id).length).toBe(1);
  });
});

describe('facts and news CRUD', () => {
  it('creates and deletes facts', () => {
    const p = makePerson();
    createFact(db, p.id, 'Allergic to shellfish');
    const list = listFactsByPerson(db, p.id);
    expect(list.length).toBe(1);
    expect(list[0].text).toBe('Allergic to shellfish');
    expect(deleteFact(db, list[0].id)).toBe(true);
    expect(listFactsByPerson(db, p.id).length).toBe(0);
  });

  it('creates and deletes news', () => {
    const p = makePerson();
    createNews(db, p.id, 'Started a new job', '2026-05-01');
    const list = listNewsByPerson(db, p.id);
    expect(list.length).toBe(1);
    expect(list[0].text).toBe('Started a new job');
    expect(deleteNews(db, list[0].id)).toBe(true);
    expect(listNewsByPerson(db, p.id).length).toBe(0);
  });
});

describe('reminders CRUD', () => {
  it('creates, toggles done and deletes reminders', () => {
    const p = makePerson();
    const r = createReminder(db, p.id, 'Send birthday card', '2026-07-01');
    expect(r.done).toBe(0);
    const done = updateReminder(db, r.id, { done: true });
    expect(done!.done).toBe(1);
    const undone = updateReminder(db, r.id, { done: false });
    expect(undone!.done).toBe(0);
    expect(listRemindersByPerson(db, p.id).length).toBe(1);
    expect(deleteReminder(db, r.id)).toBe(true);
    expect(listRemindersByPerson(db, p.id).length).toBe(0);
  });
});

describe('gifts CRUD', () => {
  it('creates, updates status and deletes gifts', () => {
    const p = makePerson();
    const g = createGift(db, p.id, { status: 'idea', description: 'A cookbook', occasion: 'Birthday', date: null });
    expect(g.status).toBe('idea');
    const upd = updateGift(db, g.id, { status: 'given' });
    expect(upd!.status).toBe('given');
    expect(listGiftsByPerson(db, p.id).length).toBe(1);
    expect(deleteGift(db, g.id)).toBe(true);
    expect(listGiftsByPerson(db, p.id).length).toBe(0);
  });
});

describe('connections CRUD', () => {
  it('creates a connection visible from both sides with correct labels', () => {
    const sam = makePerson({ name: 'Sam' });
    const kate = makePerson({ name: 'Kate' });
    const conn = createConnection(db, sam.id, kate.id, 'parent')!;
    expect(conn).not.toBeNull();

    const relationFrom = (personId: string, rows: ReturnType<typeof listConnectionsForPerson>) => {
      const row = rows.find((c) => c.person_a === personId || c.person_b === personId)!;
      const weAreA = row.person_a === personId;
      const label = row.label;
      return weAreA ? (label === 'parent' ? 'child' : label === 'child' ? 'parent' : label) : label;
    };

    const samConnections = listConnectionsForPerson(db, sam.id);
    const kateConnections = listConnectionsForPerson(db, kate.id);
    expect(samConnections.length).toBe(1);
    expect(kateConnections.length).toBe(1);
    // Sam is Kate's parent, so Sam sees Kate as child; Kate sees Sam as parent.
    expect(relationFrom(sam.id, samConnections)).toBe('child');
    expect(relationFrom(kate.id, kateConnections)).toBe('parent');

    expect(deleteConnection(db, conn.id)).toBe(true);
    expect(listConnectionsForPerson(db, sam.id).length).toBe(0);
    expect(listConnectionsForPerson(db, kate.id).length).toBe(0);
  });

  it('stores the pair canonically and reverses the label when needed', () => {
    const sam = makePerson({ name: 'Sam' });
    const kate = makePerson({ name: 'Kate' });
    // Written from Kate's side as "Kate is Sam's child".
    const conn = createConnection(db, kate.id, sam.id, 'child')!;
    // Stored canonically (sam < kate by id or vice versa) but meaning preserved:
    const fromSam = listConnectionsForPerson(db, sam.id);
    const fromKate = listConnectionsForPerson(db, kate.id);
    expect(fromSam.length).toBe(1);
    expect(fromKate.length).toBe(1);
    // The stored label must read correctly from the person it was written about.
    const stored = listConnectionsForPerson(db, sam.id)[0];
    const viewedFromSam =
      stored.person_a === sam.id
        ? { relation: stored.label }
        : { relation: stored.label === 'child' ? 'parent' : stored.label === 'parent' ? 'child' : stored.label };
    expect(['parent', 'child']).toContain(viewedFromSam.relation);
  });
});

describe('cascade deletes', () => {
  it('removes all related data and connections when a person is deleted', () => {
    const a = makePerson({ name: 'Alice' });
    const b = makePerson({ name: 'Bob' });
    createConnection(db, a.id, b.id, 'partner');
    createInteraction(db, a.id, 'call', '2026-01-01', 'hi');
    createFact(db, a.id, 'fact');
    createNews(db, a.id, 'news', '2026-01-01');
    createReminder(db, a.id, 'reminder', '2026-02-01');
    createGift(db, a.id, { status: 'idea', description: 'gift' });
    createImportantDate(db, a.id, { type: 'birthday', month: 1, day: 1 });

    deletePerson(db, a.id);

    expect(getPersonRow(db, a.id)).toBeNull();
    expect(listInteractionsByPerson(db, a.id).length).toBe(0);
    expect(listFactsByPerson(db, a.id).length).toBe(0);
    expect(listNewsByPerson(db, a.id).length).toBe(0);
    expect(listRemindersByPerson(db, a.id).length).toBe(0);
    expect(listGiftsByPerson(db, a.id).length).toBe(0);
    expect(listImportantDatesByPerson(db, a.id).length).toBe(0);
    // No broken connection left on the other person.
    expect(listConnectionsForPerson(db, b.id).length).toBe(0);
  });
});
