import { describe, it, expect } from 'vitest'
import { computeStatus, daysOverdue, effectiveCadence } from '../shared/status'
import type { Circle, Cadence } from '../shared/types'

const TODAY = new Date('2024-06-15T12:00:00')

function date(daysAgo: number): string {
  const d = new Date(TODAY)
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().slice(0, 10)
}

function dateFromToday(daysAhead: number): string {
  const d = new Date(TODAY)
  d.setDate(d.getDate() + daysAhead)
  return d.toISOString().slice(0, 10)
}

function status(circle: Circle, lastDaysAgo: number | null, opts: { override?: Cadence | 'off'; snooze?: string | null } = {}) {
  return computeStatus({
    circle,
    lastContacted: lastDaysAgo == null ? null : date(lastDaysAgo),
    cadenceOverride: opts.override,
    snoozeUntil: opts.snooze,
    today: TODAY,
  })
}

describe('cadence defaults', () => {
  it('defaults each circle to its cadence', () => {
    expect(effectiveCadence('inner', null)).toBe('monthly')
    expect(effectiveCadence('close', null)).toBe('quarterly')
    expect(effectiveCadence('wider', null)).toBe('biyearly')
    expect(effectiveCadence('distant', null)).toBe('yearly')
  })

  it('lets an override replace the default', () => {
    expect(effectiveCadence('distant', 'monthly')).toBe('monthly')
    expect(effectiveCadence('inner', 'off')).toBe('off')
  })
})

describe('monthly (inner circle)', () => {
  it('is in touch when recently contacted', () => {
    expect(status('inner', 10)).toBe('in_touch')
  })
  it('is due soon within the next week', () => {
    expect(status('inner', 26)).toBe('due_soon')
    expect(status('inner', 29)).toBe('due_soon')
  })
  it('is overdue after a month', () => {
    expect(status('inner', 30)).toBe('overdue')
    expect(status('inner', 45)).toBe('overdue')
  })
  it('is overdue when never contacted', () => {
    expect(status('inner', null)).toBe('overdue')
  })
})

describe('quarterly (close circle)', () => {
  it('is in touch well inside the period', () => {
    expect(status('close', 30)).toBe('in_touch')
  })
  it('is due soon within the next week of the quarter', () => {
    expect(status('close', 87)).toBe('due_soon')
  })
  it('is overdue past a quarter', () => {
    expect(status('close', 95)).toBe('overdue')
  })
})

describe('biyearly and yearly', () => {
  it('wider is due soon within the next week of six months, overdue after', () => {
    expect(status('wider', 170)).toBe('in_touch')
    expect(status('wider', 176)).toBe('due_soon')
    expect(status('wider', 185)).toBe('overdue')
  })
  it('distant is due soon within the next week of a year, overdue after', () => {
    expect(status('distant', 350)).toBe('in_touch')
    expect(status('distant', 360)).toBe('due_soon')
    expect(status('distant', 370)).toBe('overdue')
  })
})

describe('overrides and the off switch', () => {
  it('a shorter override makes a distant person overdue', () => {
    expect(status('distant', 40, { override: 'monthly' })).toBe('overdue')
  })
  it('turning check-ins off never yields due or overdue', () => {
    expect(status('inner', 1000, { override: 'off' })).toBe('off')
    expect(status('inner', null, { override: 'off' })).toBe('off')
  })
  it('opting out removes the person from the due list', () => {
    const s = computeStatus({ circle: 'inner', lastContacted: null, cadenceOverride: 'off', today: TODAY })
    expect(s).toBe('off')
    expect(daysOverdue({ circle: 'inner', lastContacted: null, cadenceOverride: 'off', today: TODAY })).toBe(-Infinity)
  })
})

describe('snoozing', () => {
  it('is snoozed while the snooze date is today or in the future', () => {
    expect(status('inner', 60, { snooze: dateFromToday(3) })).toBe('snoozed')
    expect(status('inner', 60, { snooze: dateFromToday(0) })).toBe('snoozed')
  })
  it('stops snoozing once the snooze date has passed', () => {
    expect(status('inner', 60, { snooze: dateFromToday(-1) })).toBe('overdue')
  })
})

describe('days overdue', () => {
  it('is positive when past the due date', () => {
    expect(daysOverdue({ circle: 'inner', lastContacted: date(40), today: TODAY })).toBe(10)
  })
  it('is negative when not yet due', () => {
    expect(daysOverdue({ circle: 'inner', lastContacted: date(10), today: TODAY })).toBe(-20)
  })
})
