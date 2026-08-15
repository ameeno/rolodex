import { describe, it, expect } from 'vitest'
import {
  nextOccurrence,
  safeDate,
  ageReachedThisYear,
  isMilestoneAge,
  upcomingDates,
  daysFromToday,
  isoDate,
} from '../shared/dates'

const FROM = new Date('2024-06-15T12:00:00')

describe('next occurrence', () => {
  it('returns this year when the date is still ahead', () => {
    const next = nextOccurrence({ month: 12, day: 25 }, FROM)
    expect(isoDate(next)).toBe('2024-12-25')
  })

  it('returns next year when the date has already passed', () => {
    const next = nextOccurrence({ month: 1, day: 5 }, FROM)
    expect(isoDate(next)).toBe('2025-01-05')
  })

  it('handles a date later in the same year', () => {
    const next = nextOccurrence({ month: 7, day: 4 }, FROM)
    expect(isoDate(next)).toBe('2024-07-04')
  })

  it('handles today itself', () => {
    const next = nextOccurrence({ month: 6, day: 15 }, FROM)
    expect(isoDate(next)).toBe('2024-06-15')
  })
})

describe('29 February', () => {
  it('occurs on 29 February in a leap year', () => {
    expect(isoDate(safeDate(2024, 2, 29))).toBe('2024-02-29')
  })

  it('is clamped to 28 February in a non-leap year', () => {
    expect(isoDate(safeDate(2025, 2, 29))).toBe('2025-02-28')
  })

  it('celebrates on 28 February in a non-leap year', () => {
    const from = new Date('2024-03-01')
    const next = nextOccurrence({ month: 2, day: 29 }, from)
    expect(isoDate(next)).toBe('2025-02-28')
  })

  it('celebrates on 29 February itself in a leap year', () => {
    const from = new Date('2027-03-01')
    const next = nextOccurrence({ month: 2, day: 29 }, from)
    expect(isoDate(next)).toBe('2028-02-29')
  })

  it('does not crash or disappear for a Feb 29 birthday from a non-leap today', () => {
    const from = new Date('2025-03-01')
    const next = nextOccurrence({ month: 2, day: 29 }, from)
    expect(Number.isNaN(next.getTime())).toBe(false)
    expect(next.getFullYear()).toBeGreaterThanOrEqual(2025)
    expect([28, 29]).toContain(next.getDate())
  })
})

describe('ages and milestones', () => {
  it('computes the age reached this year', () => {
    expect(ageReachedThisYear(1984, 2024)).toBe(40)
    expect(ageReachedThisYear(1990, 2024)).toBe(34)
  })

  it('flags ages ending in zero as milestones', () => {
    expect(isMilestoneAge(40)).toBe(true)
    expect(isMilestoneAge(50)).toBe(true)
    expect(isMilestoneAge(39)).toBe(false)
    expect(isMilestoneAge(0)).toBe(false)
  })
})

describe('upcoming dates', () => {
  it('lists only future occurrences within the horizon, sorted by days', () => {
    const dates = [
      { id: 1, person_id: 1, kind: 'birthday' as const, label: 'A', year: 1980, month: 6, day: 20, created_at: '' },
      { id: 2, person_id: 1, kind: 'birthday' as const, label: 'B', year: 1990, month: 12, day: 31, created_at: '' },
      { id: 3, person_id: 1, kind: 'birthday' as const, label: 'C', year: null, month: 1, day: 1, created_at: '' },
    ]
    const up = upcomingDates(dates, FROM, 365)
    expect(up.map((u) => u.label)).toEqual(['A', 'B', 'C'])
    expect(up[0].days).toBe(5)
    expect(up[0].age).toBe(44)
    expect(up[2].days).toBe(200)
  })

  it('excludes dates beyond the horizon', () => {
    const dates = [
      { id: 1, person_id: 1, kind: 'birthday' as const, label: 'Far', year: null, month: 12, day: 31, created_at: '' },
    ]
    const up = upcomingDates(dates, FROM, 30)
    expect(up).toHaveLength(0)
  })

  it('excludes a birthday that is today when counting days', () => {
    const dates = [
      { id: 1, person_id: 1, kind: 'birthday' as const, label: 'Today', year: null, month: 6, day: 15, created_at: '' },
    ]
    const up = upcomingDates(dates, FROM, 30)
    expect(up[0].days).toBe(0)
  })

  it('computes days correctly across a year boundary', () => {
    expect(daysFromToday(new Date('2025-01-01'), FROM)).toBe(200)
  })
})
