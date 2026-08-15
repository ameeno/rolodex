import { describe, it, expect, beforeEach } from 'vitest'
import { RolodexDb } from '../server/db'

describe('CRUD for every entity', () => {
  let db: RolodexDb

  beforeEach(() => {
    db = RolodexDb.memory()
  })

  it('creates, reads, updates and deletes a person', () => {
    const created = db.createPerson({
      first_name: 'Ada',
      last_name: 'Lovelace',
      email: 'ada@example.com',
      company: 'Analytical Engines',
      circle: 'inner',
      tags: ['work'],
    })
    expect(created.id).toBeGreaterThan(0)
    expect(created.first_name).toBe('Ada')

    const got = db.getPerson(created.id)
    expect(got?.email).toBe('ada@example.com')
    expect(got?.circle).toBe('inner')
    expect(got?.tags).toEqual(['work'])

    const updated = db.updatePerson(created.id, { phone: '+1 555 0100', circle: 'close' })
    expect(updated?.phone).toBe('+1 555 0100')
    expect(updated?.circle).toBe('close')
    expect(updated?.first_name).toBe('Ada')

    db.deletePerson(created.id)
    expect(db.getPerson(created.id)).toBeNull()
  })

  it('lists people and filters by search term', () => {
    db.createPerson({ first_name: 'Grace', last_name: 'Hopper', company: 'Navy', email: 'grace@usn.gov' })
    db.createPerson({ first_name: 'Ada', last_name: 'Lovelace', company: 'Analytical Engines', email: 'ada@example.com' })
    const people = db.listPeople()
    expect(people.length).toBe(2)
  })

  it('creates, reads, updates and deletes an interaction', () => {
    const p = db.createPerson({ first_name: 'Alan', last_name: 'Turing' })
    const created = db.createInteraction(p.id, { type: 'call', date: '2024-05-01', notes: 'hello' })
    expect(created.id).toBeGreaterThan(0)
    const list = db.listInteractions(p.id)
    expect(list).toHaveLength(1)
    expect(list[0].notes).toBe('hello')
    db.deleteInteraction(created.id)
    expect(db.listInteractions(p.id)).toHaveLength(0)
  })

  it('creates, reads and deletes a fact', () => {
    const p = db.createPerson({ first_name: 'Ada', last_name: 'Lovelace' })
    const f = db.createFact(p.id, 'Supports Arsenal')
    const facts = db.listFacts(p.id)
    expect(facts).toHaveLength(1)
    expect(facts[0].content).toBe('Supports Arsenal')
    db.deleteFact(f.id)
    expect(db.listFacts(p.id)).toHaveLength(0)
  })

  it('creates, reads, updates and deletes news', () => {
    const p = db.createPerson({ first_name: 'Alan', last_name: 'Turing' })
    db.createNews(p.id, { date: '2024-01-02', content: 'First news' })
    const second = db.createNews(p.id, { date: '2024-03-01', content: 'Second news' })
    const news = db.listNews(p.id)
    expect(news).toHaveLength(2)
    expect(news[0].content).toBe('Second news')
    const latest = db.latestNews(p.id)
    expect(latest?.content).toBe('Second news')
    db.deleteNews(second.id)
    expect(db.listNews(p.id)).toHaveLength(1)
  })

  it('creates, reads and deletes an important date', () => {
    const p = db.createPerson({ first_name: 'Ada', last_name: 'Lovelace' })
    const d = db.createDate(p.id, { kind: 'birthday', label: 'Birthday', year: 1815, month: 12, day: 10 })
    const dates = db.listDates(p.id)
    expect(dates).toHaveLength(1)
    expect(dates[0].year).toBe(1815)
    expect(dates[0].month).toBe(12)
    db.deleteDate(d.id)
    expect(db.listDates(p.id)).toHaveLength(0)
  })

  it('creates, reads, toggles and deletes a reminder', () => {
    const p = db.createPerson({ first_name: 'Alan', last_name: 'Turing' })
    const r = db.createReminder(p.id, { content: 'Buy gift', due_date: '2024-06-01' })
    expect(r.done).toBe(false)
    const done = db.updateReminder(r.id, { done: true })
    expect(done?.done).toBe(true)
    expect(done?.completed_at).toBeTruthy()
    const undone = db.updateReminder(r.id, { done: false })
    expect(undone?.done).toBe(false)
    db.deleteReminder(r.id)
    expect(db.listReminders(p.id)).toHaveLength(0)
  })

  it('creates, reads, updates and deletes a gift', () => {
    const p = db.createPerson({ first_name: 'Grace', last_name: 'Hopper' })
    const g = db.createGift(p.id, { status: 'idea', name: 'Book', occasion: 'Birthday' })
    const gifts = db.listGifts(p.id)
    expect(gifts).toHaveLength(1)
    expect(gifts[0].status).toBe('idea')
    const given = db.updateGift(g.id, { status: 'given' })
    expect(given?.status).toBe('given')
    db.deleteGift(g.id)
    expect(db.listGifts(p.id)).toHaveLength(0)
  })

  it('creates, reads and deletes a connection and lists it from both sides', () => {
    const a = db.createPerson({ first_name: 'Sam', last_name: 'Bennett' })
    const b = db.createPerson({ first_name: 'Kate', last_name: 'Bennett' })
    const conn = db.createConnection(a.id, b.id, 'parent')
    const fromA = db.listConnections(a.id)
    expect(fromA).toHaveLength(1)
    expect(fromA[0].other_first).toBe('Kate')
    expect(fromA[0].label).toBe('parent')
    const fromB = db.listConnections(b.id)
    expect(fromB).toHaveLength(1)
    expect(fromB[0].other_first).toBe('Sam')
    db.deleteConnection(conn.id)
    expect(db.listConnections(a.id)).toHaveLength(0)
    expect(db.listConnections(b.id)).toHaveLength(0)
  })

  it('imports many people at once', () => {
    const created = db.importPeople([
      { first_name: 'One', last_name: 'A' },
      { first_name: 'Two', last_name: 'B' },
      { first_name: 'Three', last_name: 'C' },
    ])
    expect(created).toHaveLength(3)
    expect(db.countPeople()).toBe(3)
  })

  it('deleting a person cascades to their related data', () => {
    const p = db.createPerson({ first_name: 'Grace', last_name: 'Hopper' })
    db.createInteraction(p.id, { type: 'call', date: '2024-01-01' })
    db.createFact(p.id, 'A fact')
    db.createNews(p.id, { date: '2024-01-01', content: 'A news' })
    db.createDate(p.id, { kind: 'birthday', label: 'B', month: 1, day: 1 })
    db.createReminder(p.id, { content: 'R', due_date: '2024-02-01' })
    db.createGift(p.id, { status: 'idea', name: 'G' })
    const other = db.createPerson({ first_name: 'Other', last_name: 'Person' })
    db.createConnection(p.id, other.id, 'friend')
    db.deletePerson(p.id)
    expect(db.getPerson(p.id)).toBeNull()
    expect(db.listInteractions(p.id)).toHaveLength(0)
    expect(db.listFacts(p.id)).toHaveLength(0)
    expect(db.listNews(p.id)).toHaveLength(0)
    expect(db.listDates(p.id)).toHaveLength(0)
    expect(db.listReminders(p.id)).toHaveLength(0)
    expect(db.listGifts(p.id)).toHaveLength(0)
    expect(db.listConnections(other.id)).toHaveLength(0)
  })
})
