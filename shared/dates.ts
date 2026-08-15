import { differenceInCalendarDays, startOfDay } from 'date-fns'
import type { ImportantDate, ImportantDateKind } from './types'
import { DATE_KIND_LABELS } from './constants'

export function isoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function startToday(d = new Date()): Date {
  return startOfDay(d)
}

/**
 * Build a calendar-safe date. If the requested (month, day) does not exist in
 * the given year (e.g. 29 February in a non-leap year), clamp to the last day
 * of the month — 29 Feb becomes 28 Feb.
 */
export function safeDate(year: number, month: number, day: number): Date {
  const d = new Date(year, month - 1, day)
  if (d.getMonth() !== month - 1 || d.getDate() !== day) {
    return new Date(year, month, 0)
  }
  return d
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function feb29Occurs(year: number): boolean {
  return isLeapYear(year)
}

/**
 * The next date on which a recurring (month, day) falls, at or after `from`.
 * Handles year boundaries and 29 February in non-leap years.
 */
export function nextOccurrence(
  date: { month: number; day: number },
  from: Date,
): Date {
  let candidate = safeDate(from.getFullYear(), date.month, date.day)
  if (differenceInCalendarDays(candidate, startOfDay(from)) < 0) {
    candidate = safeDate(from.getFullYear() + 1, date.month, date.day)
  }
  return candidate
}

/** The age a person turns in the calendar year `onYear` given a birth year. */
export function ageReachedThisYear(birthYear: number, onYear: number): number {
  return onYear - birthYear
}

/** A milestone birthday is one where the age reached this year ends in zero. */
export function isMilestoneAge(age: number): boolean {
  return age > 0 && age % 10 === 0
}

export function daysFromToday(target: Date, from: Date): number {
  return differenceInCalendarDays(startOfDay(target), startOfDay(from))
}

export function formatMonthDay(month: number, day: number, year?: number | null): string {
  const d = new Date(2000, month - 1, day)
  const label = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
  return year ? `${label}, ${year}` : label
}

export interface UpcomingDateInfo {
  label: string
  kind: ImportantDateKind
  date: string
  days: number
  age: number | null
  milestone: boolean
}

export function upcomingInfoForDate(
  date: ImportantDate,
  from: Date,
): UpcomingDateInfo | null {
  const occ = nextOccurrence(date, from)
  const days = daysFromToday(occ, from)
  if (days < 0) return null
  let age: number | null = null
  if (date.year != null) {
    age = ageReachedThisYear(date.year, occ.getFullYear())
  }
  return {
    label: date.label,
    kind: date.kind,
    date: isoDate(occ),
    days,
    age,
    milestone: date.kind === 'birthday' && age != null ? isMilestoneAge(age) : false,
  }
}

export function upcomingDates(
  dates: ImportantDate[],
  from: Date,
  horizonDays = 365,
): UpcomingDateInfo[] {
  return dates
    .map((d) => upcomingInfoForDate(d, from))
    .filter((u): u is UpcomingDateInfo => u !== null && u.days <= horizonDays)
    .sort((a, b) => a.days - b.days)
}

export function defaultLabelForKind(kind: ImportantDateKind): string {
  return DATE_KIND_LABELS[kind]
}
