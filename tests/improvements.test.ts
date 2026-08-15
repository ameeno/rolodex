// Tests for the TouchBase improvement batch: editing interactions/news/facts,
// reminder repeat + snooze, tag management, trash/undo, and deep search.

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

async function addPerson(name = 'Test Person') {
  return (await request(app).post('/api/people').send({ name })).body;
}

describe('editing interactions, news and facts', () => {
  it('edits an interaction', async () => {
    const p = await addPerson();
    const item = (await request(app).post('/api/people/' + p.id + '/interactions').send({ type: 'call', date: '2026-01-01', notes: 'hi' })).body;
    const updated = await request(app).put('/api/interactions/' + item.id).send({ type: 'email', date: '2026-02-02', notes: 'updated' });
    expect(updated.status).toBe(200);
    expect(updated.body.type).toBe('email');
    expect(updated.body.date).toBe('2026-02-02');
    expect(updated.body.notes).toBe('updated');
  });

  it('edits news', async () => {
    const p = await addPerson();
    const item = (await request(app).post('/api/people/' + p.id + '/news').send({ text: 'old', date: '2026-01-01' })).body;
    const updated = await request(app).put('/api/news/' + item.id).send({ text: 'new news', date: '2026-01-05' });
    expect(updated.body.text).toBe('new news');
    expect(updated.body.date).toBe('2026-01-05');
    const list = (await request(app).get('/api/people/' + p.id)).body;
    expect(list.latestNews.text).toBe('new news');
  });

  it('edits a fact', async () => {
    const p = await addPerson();
    const item = (await request(app).post('/api/people/' + p.id + '/facts').send({ text: 'old fact' })).body;
    const updated = await request(app).put('/api/facts/' + item.id).send({ text: 'new fact' });
    expect(updated.body.text).toBe('new fact');
  });
});

describe('reminder repeat and snooze', () => {
  it('completing a repeating reminder schedules the next occurrence', async () => {
    const p = await addPerson();
    const rem = (await request(app).post('/api/people/' + p.id + '/reminders').send({ text: 'Yearly check', dueDate: '2026-05-01', repeat: 'yearly' })).body;
    expect(rem.repeat).toBe('yearly');

    const done = await request(app).put('/api/reminders/' + rem.id).send({ done: true });
    expect(done.body.done).toBe(true);
    expect(done.body.next).not.toBeNull();
    expect(done.body.next.dueDate).toBe('2027-05-01');
    expect(done.body.next.repeat).toBe('yearly');

    const person = (await request(app).get('/api/people/' + p.id)).body;
    const open = person.reminders.filter((r: any) => !r.done);
    expect(open.length).toBe(1);
    expect(open[0].dueDate).toBe('2027-05-01');
  });

  it('non-repeating reminders do not duplicate on completion', async () => {
    const p = await addPerson();
    const rem = (await request(app).post('/api/people/' + p.id + '/reminders').send({ text: 'One off', dueDate: '2026-05-01' })).body;
    const done = await request(app).put('/api/reminders/' + rem.id).send({ done: true });
    expect(done.body.next).toBeNull();
    const person = (await request(app).get('/api/people/' + p.id)).body;
    expect(person.reminders.length).toBe(1);
  });

  it('snoozes a reminder by pushing its due date', async () => {
    const p = await addPerson();
    const rem = (await request(app).post('/api/people/' + p.id + '/reminders').send({ text: 'Snooze me', dueDate: '2026-01-01' })).body;
    const snoozed = await request(app).put('/api/reminders/' + rem.id).send({ dueDate: '2026-01-08' });
    expect(snoozed.body.dueDate).toBe('2026-01-08');
  });
});

describe('tag management', () => {
  it('renames a tag everywhere and merges into an existing tag', async () => {
    const a = await addPerson('A');
    const b = await addPerson('B');
    await request(app).put('/api/people/' + a.id).send({ tags: ['family', 'old'] });
    await request(app).put('/api/people/' + b.id).send({ tags: ['old'] });

    await request(app).put('/api/tags/old').send({ rename: 'kin' });
    let meta = (await request(app).get('/api/tags/meta')).body;
    expect(meta.tags).not.toContain('old');
    expect(meta.tags).toContain('kin');

    // Merge: rename kin -> family (already exists on person A)
    await request(app).put('/api/tags/kin').send({ rename: 'family' });
    meta = (await request(app).get('/api/tags/meta')).body;
    expect(meta.tags).not.toContain('kin');

    const detailA = (await request(app).get('/api/people/' + a.id)).body;
    const detailB = (await request(app).get('/api/people/' + b.id)).body;
    expect(detailA.tags).toContain('family');
    expect(detailB.tags).toContain('family');
    expect(detailA.tags).not.toContain('old');
  });

  it('assigns and removes tag colors', async () => {
    await addPerson('A');
    await request(app).put('/api/tags/family').send({ color: '#209dd7' });
    let meta = (await request(app).get('/api/tags/meta')).body;
    expect(meta.colors.family).toBe('#209dd7');
    await request(app).put('/api/tags/family').send({ color: null });
    meta = (await request(app).get('/api/tags/meta')).body;
    expect(meta.colors.family).toBeUndefined();
  });

  it('deletes a tag from everyone', async () => {
    const a = await addPerson('A');
    await request(app).put('/api/people/' + a.id).send({ tags: ['temporary'] });
    await request(app).delete('/api/tags/temporary');
    const detail = (await request(app).get('/api/people/' + a.id)).body;
    expect(detail.tags).not.toContain('temporary');
  });
});

describe('trash and undo', () => {
  it('snapshots a deleted person and restores them with everything', async () => {
    const p = await addPerson('Grace Hopper');
    await request(app).put('/api/people/' + p.id).send({ company: 'Navy', tags: ['work'] });
    await request(app).post('/api/people/' + p.id + '/interactions').send({ type: 'call', date: '2026-01-01', notes: 'hi' });
    await request(app).post('/api/people/' + p.id + '/facts').send({ text: 'wrote COBOL' });
    await request(app).post('/api/people/' + p.id + '/dates').send({ type: 'birthday', month: 12, day: 9, year: 1906 });

    const del = await request(app).delete('/api/people/' + p.id);
    expect(del.body.trashId).toBeTruthy();
    expect((await request(app).get('/api/people')).body.length).toBe(0);

    const restored = await request(app).post('/api/trash/' + del.body.trashId + '/restore');
    expect(restored.status).toBe(200);
    expect(restored.body.name).toBe('Grace Hopper');
    expect(restored.body.company).toBe('Navy');
    expect(restored.body.tags).toEqual(['work']);
    expect(restored.body.interactions.length).toBe(1);
    expect(restored.body.facts.length).toBe(1);
    expect(restored.body.importantDates.length).toBe(1);

    // Trash entry consumed
    const trash = (await request(app).get('/api/trash')).body;
    expect(trash.length).toBe(0);
  });

  it('purges a trash entry without restoring', async () => {
    const p = await addPerson('Gone');
    const del = await request(app).delete('/api/people/' + p.id);
    await request(app).delete('/api/trash/' + del.body.trashId);
    expect((await request(app).get('/api/trash')).body.length).toBe(0);
    expect((await request(app).get('/api/people')).body.length).toBe(0);
  });
});

describe('deep search', () => {
  it('matches notes and tags when deep=1', async () => {
    await addPerson('Alpha');
    const p = await addPerson('Beta');
    await request(app).put('/api/people/' + p.id).send({ notes: 'secret word banana', tags: ['zebra'] });

    const shallow = (await request(app).get('/api/people?search=banana')).body;
    expect(shallow.length).toBe(0);

    const deep = (await request(app).get('/api/people?search=banana&deep=1')).body;
    expect(deep.length).toBe(1);
    expect(deep[0].name).toBe('Beta');

    const byTag = (await request(app).get('/api/people?search=zebra&deep=1')).body;
    expect(byTag.length).toBe(1);
    expect(byTag[0].name).toBe('Beta');
  });
});
