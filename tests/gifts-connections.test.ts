import { describe, it, expect, beforeEach } from 'vitest'
import { RolodexDb } from '../server/db'
import { describeConnectionFrom } from '../shared/connections'

describe('gifts', () => {
  let db: RolodexDb

  beforeEach(() => {
    db = RolodexDb.memory()
  })

  it('adds a gift as an idea, given or received', () => {
    const p = db.createPerson({ first_name: 'Ada', last_name: 'Lovelace' })
    const idea = db.createGift(p.id, { status: 'idea', name: 'Book' })
    const given = db.createGift(p.id, { status: 'given', name: 'Flowers' })
    const received = db.createGift(p.id, { status: 'received', name: 'Chocolates' })
    const gifts = db.listGifts(p.id)
    expect(gifts).toHaveLength(3)
    expect(idea.status).toBe('idea')
    expect(given.status).toBe('given')
    expect(received.status).toBe('received')
  })

  it('persists status changes across a round trip', () => {
    const p = db.createPerson({ first_name: 'Grace', last_name: 'Hopper' })
    const g = db.createGift(p.id, { status: 'idea', name: 'Watch' })
    db.updateGift(g.id, { status: 'given' })
    const again = db.listGifts(p.id)[0]
    expect(again.status).toBe('given')
  })
})

describe('connections', () => {
  let db: RolodexDb

  beforeEach(() => {
    db = RolodexDb.memory()
  })

  function names(people: { id: number; first_name: string; last_name: string }[]): Record<number, string> {
    const m: Record<number, string> = {}
    for (const p of people) m[p.id] = `${p.first_name} ${p.last_name}`
    return m
  }

  it('records that Sam is Kate\'s parent and Kate sees Sam as her parent\'s child', () => {
    const sam = db.createPerson({ first_name: 'Sam', last_name: 'Jones' })
    const kate = db.createPerson({ first_name: 'Kate', last_name: 'Jones' })
    db.createConnection(sam.id, kate.id, 'parent')
    const namesMap = names([sam, kate])

    const samEdge = db.listConnections(sam.id)[0]
    const fromSam = describeConnectionFrom(
      { label: samEdge.label, person_a_id: samEdge.person_a_id, person_b_id: samEdge.person_b_id },
      namesMap,
      sam.id,
    )
    expect(fromSam).toBe('Sam Jones is Kate Jones\'s parent')

    const kateEdge = db.listConnections(kate.id)[0]
    const fromKate = describeConnectionFrom(
      { label: kateEdge.label, person_a_id: kateEdge.person_a_id, person_b_id: kateEdge.person_b_id },
      namesMap,
      kate.id,
    )
    expect(fromKate).toBe('Kate Jones is Sam Jones\'s child')
  })

  it('reads sibling symmetrically from both sides', () => {
    const a = db.createPerson({ first_name: 'One', last_name: 'S' })
    const b = db.createPerson({ first_name: 'Two', last_name: 'S' })
    db.createConnection(a.id, b.id, 'sibling')
    const namesMap = names([a, b])
    const e1 = db.listConnections(a.id)[0]
    const e2 = db.listConnections(b.id)[0]
    expect(describeConnectionFrom(e1, namesMap, a.id)).toBe('One S is Two S\'s sibling')
    expect(describeConnectionFrom(e2, namesMap, b.id)).toBe('Two S is One S\'s sibling')
  })

  it('keeps "introduced me to" reading the same from both sides', () => {
    const sam = db.createPerson({ first_name: 'Sam', last_name: 'Jones' })
    const kate = db.createPerson({ first_name: 'Kate', last_name: 'Jones' })
    db.createConnection(sam.id, kate.id, 'introduced me to')
    const namesMap = names([sam, kate])
    const e1 = db.listConnections(sam.id)[0]
    const e2 = db.listConnections(kate.id)[0]
    expect(describeConnectionFrom(e1, namesMap, sam.id)).toBe('Sam Jones introduced me to Kate Jones')
    expect(describeConnectionFrom(e2, namesMap, kate.id)).toBe('Sam Jones introduced me to Kate Jones')
  })

  it('shows a connection on both people\'s pages', () => {
    const a = db.createPerson({ first_name: 'Amy', last_name: 'L' })
    const b = db.createPerson({ first_name: 'Ben', last_name: 'L' })
    db.createConnection(a.id, b.id, 'partner')
    expect(db.listConnections(a.id)).toHaveLength(1)
    expect(db.listConnections(b.id)).toHaveLength(1)
  })

  it('deleting a person removes their connections from the other side too', () => {
    const a = db.createPerson({ first_name: 'Amy', last_name: 'L' })
    const b = db.createPerson({ first_name: 'Ben', last_name: 'L' })
    db.createConnection(a.id, b.id, 'partner')
    db.deletePerson(a.id)
    expect(db.listConnections(b.id)).toHaveLength(0)
  })
})
