import { describe, it, expect, beforeEach } from 'vitest'
import {
  parseCsv,
  parseVcf,
  mapCsvRows,
  detectDuplicates,
  normalizeEmail,
  normalizePhone,
} from '../shared/import'
import type { Person } from '../shared/types'
import { RolodexDb } from '../server/db'

describe('CSV parsing', () => {
  it('parses a CSV with a header row into rows', () => {
    const csv = 'First Name,Last Name,Email,Company\nAda,Lovelace,ada@example.com,Analytical Engines\n'
    const parsed = parseCsv(csv)
    expect(parsed.headers).toEqual(['First Name', 'Last Name', 'Email', 'Company'])
    expect(parsed.rows).toHaveLength(1)
    expect(parsed.rows[0]['Email']).toBe('ada@example.com')
  })

  it('skips blank rows', () => {
    const csv = 'Name,Email\nAlice,a@x.com\n\n,   \nGrace,grace@x.com\n'
    const parsed = parseCsv(csv)
    expect(parsed.rows).toHaveLength(2)
    expect(parsed.rows.map((r) => r.Name)).toEqual(['Alice', 'Grace'])
  })

  it('maps columns into person inputs', () => {
    const csv = 'name,email,org,city\nAda Lovelace,ada@example.com,Analytical Engines,London\n'
    const parsed = parseCsv(csv)
    const mapping = {
      first_name: 'name',
      last_name: '',
      email: 'email',
      phone: '',
      company: 'org',
      job_title: '',
      city: 'city',
      time_zone: '',
      tags: '',
      notes: '',
    }
    const people = mapCsvRows(parsed.rows, mapping)
    expect(people).toHaveLength(1)
    expect(people[0].first_name).toBe('Ada Lovelace')
    expect(people[0].email).toBe('ada@example.com')
    expect(people[0].company).toBe('Analytical Engines')
    expect(people[0].city).toBe('London')
  })

  it('splits tags from a tags column', () => {
    const csv = 'name,tags\nAda,family; work\n'
    const parsed = parseCsv(csv)
    const mapping = {
      first_name: 'name',
      last_name: '',
      email: '',
      phone: '',
      company: '',
      job_title: '',
      city: '',
      time_zone: '',
      tags: 'tags',
      notes: '',
    }
    const people = mapCsvRows(parsed.rows, mapping)
    expect(people[0].tags).toEqual(['family', 'work'])
  })
})

describe('vCard parsing', () => {
  const vcf2 = `BEGIN:VCARD
VERSION:3.0
N:Doe;Jane;;;
FN:Jane Doe
EMAIL;TYPE=WORK:jane@example.com
TEL:+1-555-0100
ORG:Acme Inc
TITLE:Engineer
END:VCARD
BEGIN:VCARD
VERSION:3.0
N:Smith;John;;;
FN:John Smith
EMAIL:john@example.com
END:VCARD
`

  it('parses multiple cards from a vCard file', () => {
    const people = parseVcf(vcf2)
    expect(people).toHaveLength(2)
    expect(people[0]).toMatchObject({
      first_name: 'Jane',
      last_name: 'Doe',
      email: 'jane@example.com',
      phone: '+1-555-0100',
      company: 'Acme Inc',
      job_title: 'Engineer',
    })
    expect(people[1].first_name).toBe('John')
    expect(people[1].last_name).toBe('Smith')
  })

  it('handles cards without a structured N field by splitting FN', () => {
    const vcf = 'BEGIN:VCARD\nVERSION:3.0\nFN:Ada Lovelace\nEND:VCARD\n'
    const people = parseVcf(vcf)
    expect(people[0]).toMatchObject({ first_name: 'Ada', last_name: 'Lovelace' })
  })

  it('returns an empty list for garbage input', () => {
    expect(parseVcf('not a vcard')).toHaveLength(0)
  })
})

describe('duplicate detection', () => {
  let db: RolodexDb
  let existing: Person[]

  beforeEach(() => {
    db = RolodexDb.memory()
    db.createPerson({ first_name: 'Jane', last_name: 'Doe', email: 'jane@example.com', phone: '+1-555-0100' })
    db.createPerson({ first_name: 'John', last_name: 'Smith', email: 'john@example.com' })
    existing = db.listPeople()
  })

  it('flags a duplicate by email', () => {
    const dups = detectDuplicates([{ first_name: 'Jane', last_name: 'Doe', email: 'JANE@example.com' }], existing)
    expect(dups[0]).toBe(existing[0].id)
  })

  it('flags a duplicate by phone', () => {
    const dups = detectDuplicates([{ first_name: 'Jane', last_name: 'Doe', phone: '+1 555 0100' }], existing)
    expect(dups[0]).toBe(existing[0].id)
  })

  it('flags a duplicate by name when no email or phone matches', () => {
    const dups = detectDuplicates([{ first_name: 'John', last_name: 'Smith' }], existing)
    expect(dups[0]).toBe(existing[1].id)
  })

  it('does not flag a genuinely new person', () => {
    const dups = detectDuplicates([{ first_name: 'Grace', last_name: 'Hopper', email: 'grace@usn.gov' }], existing)
    expect(dups[0]).toBeUndefined()
  })

  it('normalises emails and phones for comparison', () => {
    expect(normalizeEmail('  Jane@Example.com ')).toBe('jane@example.com')
    expect(normalizePhone('+1 (555) 010-0999')).toBe('15550100999')
  })
})
