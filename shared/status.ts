import { differenceInCalendarDays, startOfDay } from 'date-fns'
import { CADENCE_DAYS, CIRCLE_DEFAULT_CADENCE } from './constants'
import type { Cadence, CheckInStatus, Circle } from './types'

export function effectiveCadence(
  circle: Circle,
  override: Cadence | 'off' | null | undefined,
): Cadence | 'off' {
  if (override) return override
  return CIRCLE_DEFAULT_CADENCE[circle]
}

export interface StatusInput {
  circle: Circle
  cadenceOverride?: Cadence | 'off' | null
  snoozeUntil?: string | null
  lastContacted?: string | null
  today?: Date
}

export function computeStatus(input: StatusInput): CheckInStatus {
  const today = startOfDay(input.today ?? new Date())
  if (input.snoozeUntil) {
    const snooze = startOfDay(new Date(input.snoozeUntil))
    if (differenceInCalendarDays(snooze, today) >= 0) return 'snoozed'
  }
  const cadence = effectiveCadence(input.circle, input.cadenceOverride)
  if (cadence === 'off') return 'off'
  if (!input.lastContacted) return 'overdue'
  const days = differenceInCalendarDays(today, startOfDay(new Date(input.lastContacted)))
  const period = CADENCE_DAYS[cadence]
  if (days >= period) return 'overdue'
  if (days >= period - 7) return 'due_soon'
  return 'in_touch'
}

/**
 * Number of days a person is past their check-in due date. Used to sort the
 * who-to-contact list, most overdue first. Negative means not yet due.
 */
export function daysOverdue(input: StatusInput): number {
  const today = startOfDay(input.today ?? new Date())
  if (input.snoozeUntil) {
    const snooze = startOfDay(new Date(input.snoozeUntil))
    if (differenceInCalendarDays(snooze, today) >= 0) return -Infinity
  }
  const cadence = effectiveCadence(input.circle, input.cadenceOverride)
  if (cadence === 'off') return -Infinity
  if (!input.lastContacted) return CADENCE_DAYS[cadence]
  const days = differenceInCalendarDays(today, startOfDay(new Date(input.lastContacted)))
  return days - CADENCE_DAYS[cadence]
}
