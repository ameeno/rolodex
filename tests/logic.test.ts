// Unit tests for the pure domain logic: circles, cadences, check-in status,
// recurring-date arithmetic and connection labels.

import { describe, it, expect } from 'vitest';
import {
  addDaysISO,
  checkinStatus,
  currentAge,
  daysBetweenISO,
  effectiveCadenceDays,
  isLeapYear,
  nextOccurrence,
  reverseConnectionLabel,
  toE164,
  toTelHref,
  todayISO,
} from '../shared/logic';
import type { Circle } from '../shared/types';
import type { StatusInput } from '../shared/types';

const T = todayISO();

function status(over: Partial<StatusInput> = {}): StatusInput {
  return {
    circle: 'close' as Circle,
    cadenceOverrideDays: null,
    checkinsEnabled: true,
    snoozeUntil: null,
    lastContacted: addDaysISO(T, -10),
    ...over,
  };
}

describe('effectiveCadenceDays', () => {
  it('uses circle defaults when no override', () => {
    expect(effectiveCadenceDays('inner', null)).toBe(30);
    expect(effectiveCadenceDays('close', null)).toBe(90);
    expect(effectiveCadenceDays('wider', null)).toBe(180);
    expect(effectiveCadenceDays('distant', null)).toBe(365);
  });
  it('honours per-person overrides', () => {
    expect(effectiveCadenceDays('inner', 14)).toBe(14);
    expect(effectiveCadenceDays('distant', 60)).toBe(60);
  });
  it('ignores invalid overrides', () => {
    expect(effectiveCadenceDays('close', 0)).toBe(90);
    expect(effectiveCadenceDays('close', -5)).toBe(90);
  });
});

describe('checkinStatus', () => {
  it('is in_touch when last contact is comfortably within cadence', () => {
    expect(checkinStatus(status({ lastContacted: addDaysISO(T, -5) }), T)).toBe('in_touch');
    expect(checkinStatus(status({ lastContacted: addDaysISO(T, -29) }), T)).toBe('in_touch');
  });
  it('is due_soon within the next 7 days', () => {
    // close circle = 90 days; -83 means due in 7 days; -90 due today.
    expect(checkinStatus(status({ lastContacted: addDaysISO(T, -83) }), T)).toBe('due_soon');
    expect(checkinStatus(status({ lastContacted: addDaysISO(T, -90) }), T)).toBe('due_soon');
  });
  it('is overdue after the cadence has passed', () => {
    expect(checkinStatus(status({ lastContacted: addDaysISO(T, -91) }), T)).toBe('overdue');
    expect(checkinStatus(status({ circle: 'inner', lastContacted: addDaysISO(T, -31) }), T)).toBe('overdue');
  });
  it('is overdue when never contacted', () => {
    expect(checkinStatus(status({ lastContacted: null }), T)).toBe('overdue');
  });
  it('respects a shorter per-person cadence', () => {
    expect(checkinStatus(status({ circle: 'distant', cadenceOverrideDays: 14, lastContacted: addDaysISO(T, -20) }), T)).toBe('overdue');
  });
  it('is off when check-ins are disabled', () => {
    expect(checkinStatus(status({ checkinsEnabled: false, lastContacted: addDaysISO(T, -200) }), T)).toBe('off');
  });
  it('is snoozed while the snooze date is in the future', () => {
    expect(checkinStatus(status({ snoozeUntil: addDaysISO(T, 10), lastContacted: addDaysISO(T, -200) }), T)).toBe('snoozed');
  });
  it('is not snoozed once the snooze date has passed', () => {
    expect(checkinStatus(status({ snoozeUntil: addDaysISO(T, -2), lastContacted: addDaysISO(T, -200) }), T)).toBe('overdue');
  });
});

describe('recurring date arithmetic', () => {
  it('finds the next occurrence in the same year', () => {
    const occ = nextOccurrence(9, 15, 1990, '2026-08-15');
    expect(occ.date).toBe('2026-09-15');
    expect(occ.age).toBe(36);
    expect(occ.isMilestone).toBe(false);
  });
  it('rolls over to the next year', () => {
    const occ = nextOccurrence(1, 5, 1988, '2026-08-15');
    expect(occ.date).toBe('2027-01-05');
    expect(occ.age).toBe(39);
  });
  it('handles a date that is today', () => {
    const occ = nextOccurrence(8, 15, 2000, '2026-08-15');
    expect(occ.date).toBe('2026-08-15');
    expect(occ.age).toBe(26);
  });
  it('flags milestone birthdays (age ends in zero)', () => {
    const occ = nextOccurrence(9, 15, 1986, '2026-08-15');
    expect(occ.age).toBe(40);
    expect(occ.isMilestone).toBe(true);
  });
  it('handles a Feb 29 birthday in a leap year without shifting', () => {
    const occ = nextOccurrence(2, 29, 1992, '2028-01-01');
    expect(occ.date).toBe('2028-02-29');
    expect(occ.shifted).toBe(false);
  });
  it('shifts a Feb 29 birthday to Feb 28 in a non-leap year — never disappears', () => {
    const occ = nextOccurrence(2, 29, 1992, '2026-01-01');
    expect(occ.date).toBe('2026-02-28');
    expect(occ.shifted).toBe(true);
    // And the following occurrence is again Feb 28 (2027 is not a leap year);
    // it returns to Feb 29 in the next leap year.
    const next = nextOccurrence(2, 29, 1992, '2026-03-01');
    expect(next.date).toBe('2027-02-28');
    const leap = nextOccurrence(2, 29, 1992, '2027-03-01');
    expect(leap.date).toBe('2028-02-29');
    expect(leap.shifted).toBe(false);
  });
  it('works with an unknown year', () => {
    const occ = nextOccurrence(12, 25, null, '2026-08-15');
    expect(occ.date).toBe('2026-12-25');
    expect(occ.age).toBeNull();
    expect(occ.isMilestone).toBe(false);
  });
  it('isLeapYear and daysBetweenISO behave', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2025)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(daysBetweenISO('2026-08-10', '2026-08-15')).toBe(5);
    expect(daysBetweenISO('2026-08-15', '2026-08-10')).toBe(-5);
  });
});

describe('currentAge', () => {
  it('computes the age on and after the birthday', () => {
    expect(currentAge(1990, 8, 15, '2026-08-15')).toBe(36);
    expect(currentAge(1990, 8, 15, '2026-08-16')).toBe(36);
    expect(currentAge(1990, 8, 15, '2026-08-14')).toBe(35);
  });
  it('falls back to year-only subtraction', () => {
    expect(currentAge(1990, null, null, '2026-08-15')).toBe(36);
  });
});

describe('toE164 phone normalization for tel: links', () => {
  it('keeps + international numbers, stripping separators', () => {
    expect(toE164('+44 20 7946 0991')).toBe('+442079460991');
    expect(toE164('+1 (415) 555-0112')).toBe('+14155550112');
    expect(toE164('+52 (55) 5555-0123')).toBe('+525555550123');
  });
  it('drops the UK "(0)" international form', () => {
    expect(toE164('+44 (0) 20 7946 0991')).toBe('+442079460991');
  });
  it('converts a leading 00 international prefix to +', () => {
    expect(toE164('0044 20 7946 0991')).toBe('+442079460991');
  });
  it('converts UK-local 0 numbers to +44 by default', () => {
    expect(toE164('020 7946 0991')).toBe('+442079460991');
    expect(toE164('07700 900123')).toBe('+447700900123');
  });
  it('uses a custom country code when provided', () => {
    expect(toE164('020 7946 0991', '1')).toBe('+12079460991');
  });
  it('leaves ambiguous local numbers as bare digits', () => {
    expect(toE164('(415) 555-0112')).toBe('4155550112');
  });
  it('returns empty/null for blank input', () => {
    expect(toE164('')).toBe('');
    expect(toTelHref(null)).toBeNull();
    expect(toTelHref('')).toBeNull();
  });
  it('builds a tel: href', () => {
    expect(toTelHref('+44 (0) 20 7946 0991')).toBe('tel:+442079460991');
  });
});

describe('connection labels', () => {
  it('reverses parent/child and keeps symmetric labels', () => {
    expect(reverseConnectionLabel('parent')).toBe('child');
    expect(reverseConnectionLabel('child')).toBe('parent');
    expect(reverseConnectionLabel('partner')).toBe('partner');
    expect(reverseConnectionLabel('sibling')).toBe('sibling');
    expect(reverseConnectionLabel('colleague')).toBe('colleague');
    expect(reverseConnectionLabel('introduced')).toBe('introduced');
  });
});
