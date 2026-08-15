import { describe, it, expect, beforeEach } from 'vitest'
import { RolodexDb } from '../server/db'
import { computeStatus } from '../shared/status'

describe('interactions and last contacted', () => {
  let db: RolodexDb
  let personId: number

  beforeEach(() => {
    db = RolodexDb.memory()
    const p = db.createPerson({ first_name: 'Grace', last_name: 'Hopper', circle: 'inner' })
    personId = p.id
  })

  it('last contacted is null when there are no interactions', () => {
    expect(db.lastContacted(personId)).toBeNull()
  })

  it('last contacted is the most recent interaction date', () => {
    db.createInteraction(personId, { type: 'message', date: '2024-01-10', notes: '' })
    db.createInteraction(personId, { type: 'call', date: '2024-03-05', notes: '' })
    expect(db.lastContacted(personId)).toBe('2024-03-05')
  })

  it('logging a new interaction recalculates last contacted', () => {
    db.createInteraction(personId, { type: 'email', date: '2024-01-01', notes: '' })
    expect(db.lastContacted(personId)).toBe('2024-01-01')
    db.createInteraction(personId, { type: 'meetup', date: '2024-06-01', notes: 'coffee' })
    expect(db.lastContacted(personId)).toBe('2024-06-01')
  })

  it('check-in status derives from the newest interaction', () => {
    const base = { circle: 'inner' as const, today: new Date('2024-06-15') }
    db.createInteraction(personId, { type: 'call', date: '2024-01-15', notes: '' })
    expect(computeStatus({ ...base, lastContacted: db.lastContacted(personId) })).toBe('overdue')
    db.createInteraction(personId, { type: 'call', date: '2024-06-10', notes: '' })
    expect(computeStatus({ ...base, lastContacted: db.lastContacted(personId) })).toBe('in_touch')
  })

  it('lists interactions newest first', () => {
    db.createInteraction(personId, { type: 'call', date: '2024-03-01', notes: '' })
    db.createInteraction(personId, { type: 'call', date: '2024-06-01', notes: 'latest' })
    const list = db.listInteractions(personId)
    expect(list[0].date).toBe('2024-06-01')
    expect(list[0].notes).toBe('latest')
  })

  it('deleting an interaction rolls last contacted back', () => {
    const older = db.createInteraction(personId, { type: 'call', date: '2024-01-01', notes: '' })
    const newer = db.createInteraction(personId, { type: 'call', date: '2024-05-01', notes: '' })
    expect(db.lastContacted(personId)).toBe('2024-05-01')
    db.deleteInteraction(newer.id)
    expect(db.lastContacted(personId)).toBe('2024-01-01')
    db.deleteInteraction(older.id)
    expect(db.lastContacted(personId)).toBeNull()
  })
})

describe('reminders', () => {
  let db: RolodexDb

  beforeEach(() => {
    db = RolodexDb.memory()
  })

  it('toggles a reminder done and not-done', () => {
    const p = db.createPerson({ first_name: 'Alan', last_name: 'Turing' })
    const r = db.createReminder(p.id, { content: 'Call mum', due_date: '2024-06-01' })
    expect(db.listReminders(p.id)[0].done).toBe(false)
    db.updateReminder(r.id, { done: true })
    expect(db.listReminders(p.id)[0].done).toBe(true)
    db.updateReminder(r.id, { done: false })
    expect(db.listReminders(p.id)[0].done).toBe(false)
  })

  it('persists the completed_at timestamp when completed', () => {
    const p = db.createPerson({ first_name: 'Ada', last_name: 'Lovelace' })
    const r = db.createReminder(p.id, { content: 'Buy flowers', due_date: '2024-06-01' })
    const done = db.updateReminder(r.id, { done: true })
    expect(done?.done).toBe(true)
    expect(done?.completed_at).not.toBeNull()
  })

  it('latest news becomes the person latest news', () => {
    const p = db.createPerson({ first_name: 'Ada', last_name: 'Lovelace' })
    db.createNews(p.id, { date: '2024-01-01', content: 'Old news' })
    db.createNews(p.id, { date: '2024-06-01', content: 'New news' })
    const enriched = db.enrichPerson(p)
    expect(enriched.latest_news).toBe('New news')
  })
})
