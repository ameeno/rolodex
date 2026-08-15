// API-level tests (supertest): add/edit/delete/search people, interactions
// recalculating last contacted and status, reminders, connections from both
// sides, and the import flow end to end.

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../server/db';
import { createApp } from '../server/index';

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDb(':memory:');
  app = createApp(db);
});

describe('people API', () => {
  it('adds, edits and deletes a person — changes persist across requests', async () => {
    const created = await request(app).post('/api/people').send({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      company: 'Navy',
      circle: 'inner',
      tags: ['work'],
    });
    expect(created.status).toBe(201);
    const id = created.body.id;
    expect(created.body.name).toBe('Grace Hopper');

    const listed = await request(app).get('/api/people');
    expect(listed.body.length).toBe(1);
    expect(listed.body[0].name).toBe('Grace Hopper');
    expect(listed.body[0].tags).toEqual(['work']);

    const updated = await request(app).put('/api/people/' + id).send({ company: 'US Navy', circle: 'wider' });
    expect(updated.status).toBe(200);
    expect(updated.body.company).toBe('US Navy');
    expect(updated.body.circle).toBe('wider');

    const fetched = await request(app).get('/api/people/' + id);
    expect(fetched.body.company).toBe('US Navy');

    const deleted = await request(app).delete('/api/people/' + id);
    expect(deleted.status).toBe(200);
    expect((await request(app).get('/api/people')).body.length).toBe(0);
  });

  it('searches by name, company and email', async () => {
    await request(app).post('/api/people').send({ name: 'Alan Turing', company: 'Bletchley', email: 'alan@example.com' });
    await request(app).post('/api/people').send({ name: 'Joan Clarke', company: 'Bletchley', email: 'joan@example.com' });
    await request(app).post('/api/people').send({ name: 'Katherine Johnson', company: 'NASA', email: 'kate@example.com' });

    const byName = await request(app).get('/api/people?search=turing');
    expect(byName.body.map((p: any) => p.name)).toEqual(['Alan Turing']);

    const byCompany = await request(app).get('/api/people?search=bletchley');
    expect(byCompany.body.length).toBe(2);

    const byEmail = await request(app).get('/api/people?search=joan@example.com');
    expect(byEmail.body.length).toBe(1);
    expect(byEmail.body[0].name).toBe('Joan Clarke');
  });

  it('filters by circle and tag', async () => {
    await request(app).post('/api/people').send({ name: 'A', circle: 'inner', tags: ['family'] });
    await request(app).post('/api/people').send({ name: 'B', circle: 'distant', tags: ['family'] });
    await request(app).post('/api/people').send({ name: 'C', circle: 'distant', tags: ['work'] });

    const inner = await request(app).get('/api/people?circle=inner');
    expect(inner.body.length).toBe(1);

    const distant = await request(app).get('/api/people?circle=distant');
    expect(distant.body.length).toBe(2);

    const tag = await request(app).get('/api/people?tag=work');
    expect(tag.body.length).toBe(1);

    const both = await request(app).get('/api/people?circle=distant&tag=family');
    expect(both.body.length).toBe(1);
  });

  it('requires a name', async () => {
    const res = await request(app).post('/api/people').send({ name: '   ' });
    expect(res.status).toBe(400);
  });
});

describe('interactions and derived status', () => {
  it('logging an interaction updates last contacted and check-in status immediately', async () => {
    const created = await request(app).post('/api/people').send({ name: 'Zoe', circle: 'inner' });
    const id = created.body.id;

    let person = (await request(app).get('/api/people/' + id)).body;
    expect(person.lastContacted).toBeNull();
    expect(person.checkinStatus).toBe('overdue');

    await request(app).post('/api/people/' + id + '/interactions').send({
      type: 'call',
      date: new Date().toISOString().slice(0, 10),
      notes: 'Great chat',
    });

    person = (await request(app).get('/api/people/' + id)).body;
    expect(person.lastContacted).toBe(new Date().toISOString().slice(0, 10));
    expect(person.checkinStatus).toBe('in_touch');

    // And in the list endpoint too.
    const list = await request(app).get('/api/people');
    expect(list.body[0].checkinStatus).toBe('in_touch');
  });

  it('shows interactions newest first on the person', async () => {
    const created = await request(app).post('/api/people').send({ name: 'Zoe' });
    const id = created.body.id;
    await request(app).post('/api/people/' + id + '/interactions').send({ type: 'email', date: '2026-01-01' });
    await request(app).post('/api/people/' + id + '/interactions').send({ type: 'call', date: '2026-02-01' });
    const detail = (await request(app).get('/api/people/' + id)).body;
    expect(detail.interactions.map((i: any) => i.type)).toEqual(['call', 'email']);
  });
});

describe('reminders API', () => {
  it('creates, toggles and persists a reminder', async () => {
    const created = await request(app).post('/api/people').send({ name: 'Zoe' });
    const id = created.body.id;
    const rem = await request(app).post('/api/people/' + id + '/reminders').send({ text: 'Call back', dueDate: '2026-05-01' });
    expect(rem.status).toBe(201);
    expect(rem.body.done).toBe(false);

    const toggled = await request(app).put('/api/reminders/' + rem.body.id).send({ done: true });
    expect(toggled.body.done).toBe(true);

    const detail = (await request(app).get('/api/people/' + id)).body;
    expect(detail.reminders[0].done).toBe(true);

    await request(app).delete('/api/reminders/' + rem.body.id);
    expect((await request(app).get('/api/people/' + id)).body.reminders.length).toBe(0);
  });
});

describe('news and latest news', () => {
  it('adding news makes it the latest news', async () => {
    const created = await request(app).post('/api/people').send({ name: 'Zoe' });
    const id = created.body.id;
    await request(app).post('/api/people/' + id + '/news').send({ text: 'Moved to Lisbon', date: '2026-01-10' });
    await request(app).post('/api/people/' + id + '/news').send({ text: 'New baby!', date: '2026-02-20' });

    const list = await request(app).get('/api/people');
    expect(list.body[0].latestNews.text).toBe('New baby!');
  });
});

describe('connections API', () => {
  it('a connection created from one person appears correctly on the other side', async () => {
    const sam = (await request(app).post('/api/people').send({ name: 'Sam' })).body;
    const kate = (await request(app).post('/api/people').send({ name: 'Kate' })).body;

    await request(app).post('/api/connections').send({ personA: sam.id, personB: kate.id, label: 'parent' });

    const samDetail = (await request(app).get('/api/people/' + sam.id)).body;
    const kateDetail = (await request(app).get('/api/people/' + kate.id)).body;

    expect(samDetail.connections[0].otherName).toBe('Kate');
    expect(samDetail.connections[0].relation).toBe('child'); // Sam's child
    expect(kateDetail.connections[0].otherName).toBe('Sam');
    expect(kateDetail.connections[0].relation).toBe('parent'); // Kate's parent

    // Deleting Sam leaves no broken connection on Kate's page.
    await request(app).delete('/api/people/' + sam.id);
    const kateAfter = (await request(app).get('/api/people/' + kate.id)).body;
    expect(kateAfter.connections).toEqual([]);
  });
});

describe('import API', () => {
  it('previews and imports a CSV, skipping duplicates', async () => {
    await request(app).post('/api/people').send({ name: 'Margaret Chen', email: 'margaret.chen@example.com' });

    const csv = 'Name,Email,Phone\nDana White,dana@example.com,+1\nMargaret Chen,margaret.chen@example.com,+2\nBob Stone,bob@example.com,+3\n';
    const preview = await request(app).post('/api/import/preview').send({ fileName: 'contacts.csv', content: csv });
    expect(preview.body.newCount).toBe(2);
    expect(preview.body.duplicateCount).toBe(1);

    const imported = await request(app).post('/api/import').send({ fileName: 'contacts.csv', content: csv, skipDuplicates: true });
    expect(imported.status).toBe(201);
    expect(imported.body.created.length).toBe(2);
    expect(imported.body.skipped).toBe(1);
    expect((await request(app).get('/api/people')).body.length).toBe(3);

    // Importing again without skipping would create a duplicate of Dana.
    const again = await request(app).post('/api/import').send({ fileName: 'contacts.csv', content: csv, skipDuplicates: false });
    expect(again.body.created.length).toBe(3);
    expect((await request(app).get('/api/people')).body.length).toBe(6);
  });

  it('imports a vCard photo as a stored BLOB served by the photo endpoint', async () => {
    const vcf =
      'BEGIN:VCARD\r\nVERSION:3.0\r\n' +
      'FN:Photo Person\r\n' +
      'EMAIL:photo@example.com\r\n' +
      'PHOTO;ENCODING=B;TYPE=JPEG:iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==\r\n' +
      'END:VCARD\r\n';
    const imported = await request(app).post('/api/import').send({ fileName: 'photo.vcf', content: vcf, skipDuplicates: true });
    expect(imported.body.created.length).toBe(1);
    const person = imported.body.created[0];
    expect(person.hasPhoto).toBe(true);
    expect(person.photoUrl).toBeTruthy();
    const photo = await request(app).get(person.photoUrl);
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/jpeg');
    expect(photo.body.length).toBeGreaterThan(16);
  });

  it('imports a vCard with birthday', async () => {
    const vcf = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Imported Person\r\nEMAIL:imp@example.com\r\nBDAY:19900415\r\nEND:VCARD\r\n';
    const preview = await request(app).post('/api/import/preview').send({ fileName: 'c.vcf', content: vcf });
    expect(preview.body.format).toBe('vcard');
    expect(preview.body.newCount).toBe(1);

    const imported = await request(app).post('/api/import').send({ fileName: 'c.vcf', content: vcf, skipDuplicates: true });
    expect(imported.body.created.length).toBe(1);
    const person = imported.body.created[0];
    expect(person.name).toBe('Imported Person');
    expect(person.importantDates.length).toBe(1);
    expect(person.importantDates[0].type).toBe('birthday');
    expect(person.importantDates[0].year).toBe(1990);
  });
});

describe('timeline API', () => {
  it('combines interactions, news and completed reminders across people', async () => {
    const a = (await request(app).post('/api/people').send({ name: 'Alpha' })).body;
    const b = (await request(app).post('/api/people').send({ name: 'Beta' })).body;
    await request(app).post('/api/people/' + a.id + '/interactions').send({ type: 'call', date: '2026-01-05' });
    await request(app).post('/api/people/' + b.id + '/news').send({ text: 'News!', date: '2026-01-10' });
    const rem = await request(app).post('/api/people/' + a.id + '/reminders').send({ text: 'Done thing', dueDate: '2026-01-01' });
    await request(app).put('/api/reminders/' + rem.body.id).send({ done: true });

    const all = await request(app).get('/api/timeline');
    expect(all.body.length).toBe(3);
    // newest first
    expect(all.body[0].kind).toBe('news');
    expect(all.body[0].personName).toBe('Beta');

    const filtered = await request(app).get('/api/timeline?kind=interaction');
    expect(filtered.body.length).toBe(1);
    expect(filtered.body[0].type).toBe('call');

    const byPerson = await request(app).get('/api/timeline?personId=' + a.id);
    expect(byPerson.body.length).toBe(2);
  });
});
