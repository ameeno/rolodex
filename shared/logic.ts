// Pure domain logic: circles, cadences, check-in status and recurring-date arithmetic.
// Kept dependency-light so it can run identically on the server, the client and in tests.

import type {
  Circle,
  CheckinStatus,
  DateOccurrence,
  StatusInput,
} from './types';

export const CIRCLES: Circle[] = ['inner', 'close', 'wider', 'distant'];

export const CIRCLE_LABELS: Record<Circle, string> = {
  inner: 'Inner',
  close: 'Close',
  wider: 'Wider',
  distant: 'Distant',
};

/** Default check-in cadence per circle, in days. */
export const CIRCLE_DEFAULT_CADENCE_DAYS: Record<Circle, number> = {
  inner: 30, // monthly
  close: 90, // quarterly
  wider: 180, // every six months
  distant: 365, // yearly
};

/** Named cadence presets offered when overriding a person's cadence. */
export const CADENCE_PRESETS: { label: string; days: number | null }[] = [
  { label: 'Follow circle default', days: null },
  { label: 'Every 2 weeks', days: 14 },
  { label: 'Monthly', days: 30 },
  { label: 'Quarterly', days: 90 },
  { label: 'Every 6 months', days: 180 },
  { label: 'Yearly', days: 365 },
];

export const INTERACTION_LABELS: Record<string, string> = {
  call: 'Call',
  message: 'Message',
  email: 'Email',
  meetup: 'Met up',
  other: 'Other',
};

export const IMPORTANT_DATE_LABELS: Record<string, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  work_anniversary: 'Work anniversary',
  child_birthday: "Child's birthday",
  other: 'Other',
};

export const CONNECTION_LABELS: Record<string, string> = {
  partner: 'Partner',
  parent: 'Parent',
  child: 'Child',
  sibling: 'Sibling',
  colleague: 'Colleague at',
  introduced: 'Introduced me to',
};

/**
 * The label to show for a connection as seen from the *other* side.
 * parent <-> child reverse; everything else is symmetric.
 */
export function reverseConnectionLabel(label: string): string {
  if (label === 'parent') return 'child';
  if (label === 'child') return 'parent';
  return label;
}

/** Effective cadence in days for a person, honouring the per-person override. */
export function effectiveCadenceDays(
  circle: Circle,
  overrideDays: number | null,
): number {
  if (overrideDays != null && overrideDays > 0) return overrideDays;
  return CIRCLE_DEFAULT_CADENCE_DAYS[circle];
}

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z'));
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Add whole days to an ISO date, returning an ISO date. */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Whole days between two ISO dates (b - a). */
export function daysBetweenISO(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00Z').getTime();
  const db = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((db - da) / 86400000);
}

/** Compare two ISO dates; -1, 0 or 1. */
export function compareISO(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  // month is 1-based
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * The next occurrence on or after `from` of a yearly date (month/day), with a
 * known or unknown year. Feb 29 shifts to Feb 28 in non-leap years so it
 * never disappears from the calendar.
 */
export function nextOccurrence(
  month: number,
  day: number,
  year: number | null,
  from: string = todayISO(),
): DateOccurrence {
  const [fy, fm, fd] = from.split('-').map(Number);
  const fromTime = Date.UTC(fy, fm - 1, fd);

  let targetYear = fy;
  // The occurrence in the target year; shift Feb 29 -> Feb 28 in non-leap years.
  const occurrenceIn = (y: number): { month: number; day: number } => {
    if (month === 2 && day === 29 && !isLeapYear(y)) return { month: 2, day: 28 };
    return { month, day };
  };

  let occ = occurrenceIn(targetYear);
  let t = Date.UTC(targetYear, occ.month - 1, occ.day);
  if (t < fromTime) {
    targetYear += 1;
    occ = occurrenceIn(targetYear);
    t = Date.UTC(targetYear, occ.month - 1, occ.day);
  }

  const date = `${targetYear}-${String(occ.month).padStart(2, '0')}-${String(occ.day).padStart(2, '0')}`;
  const shifted = !(occ.month === month && occ.day === day);
  const age = year != null ? targetYear - year : null;
  const isMilestone = age != null && age > 0 && age % 10 === 0;
  return { date, year: targetYear, age, isMilestone, shifted };
}

/** Current age given a birth year and (optionally) month/day. */
export function currentAge(
  birthYear: number,
  month: number | null,
  day: number | null,
  from: string = todayISO(),
): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  let age = fy - birthYear;
  if (month != null && day != null) {
    const hadBirthday = fm > month || (fm === month && fd >= day);
    if (!hadBirthday) age -= 1;
  }
  return age;
}

/**
 * Derived check-in status for a person.
 *
 * - off: check-ins turned off for this person.
 * - snoozed: snoozed until a date in the future (they are on the list but not nudging).
 * - overdue: last contact is more than the cadence ago (or never contacted).
 * - due_soon: next due within the next 7 days.
 * - in_touch: otherwise.
 */
export function checkinStatus(input: StatusInput, today: string = todayISO()): CheckinStatus {
  if (!input.checkinsEnabled) return 'off';
  if (input.snoozeUntil && input.snoozeUntil > today) return 'snoozed';

  const last = input.lastContacted;
  if (!last) return 'overdue';

  const cadence = effectiveCadenceDays(input.circle, input.cadenceOverrideDays);
  const due = addDaysISO(last, cadence);
  if (due < today) return 'overdue';
  if (daysBetweenISO(today, due) <= 7) return 'due_soon';
  return 'in_touch';
}

/** The date a person's next check-in is due (ISO), or null when they can't be due. */
export function nextDueDate(input: StatusInput): string | null {
  if (!input.checkinsEnabled) return null;
  if (input.snoozeUntil && input.snoozeUntil > todayISO()) return null;
  if (!input.lastContacted) return null;
  return addDaysISO(input.lastContacted, effectiveCadenceDays(input.circle, input.cadenceOverrideDays));
}

export function formatAge(age: number | null, isMilestone: boolean): string | null {
  if (age == null) return null;
  if (isMilestone) return `turns ${age} this year`;
  return `age ${age}`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_COLORS = [
  '#209dd7', '#753991', '#ecad0a', '#3f7d5a', '#c25e4a', '#4a6fa5',
  '#b0722f', '#6b5b95', '#388e8e', '#7d5a3c', '#516e91', '#8a5a44',
];

/** Deterministic flat color for an avatar fallback, derived from the name. */
export function colorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function normalizeForMatch(value: string | null | undefined): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@.+_-]/g, '');
}

/**
 * Normalize a phone number into E.164 form for tel: links.
 *
 * - keeps a leading '+', strips every other non-digit (brackets, hyphens,
 *   spaces)
 * - drops the UK "(0)" international form: +44 (0) 20 … -> +4420…
 * - converts a leading "00" international prefix to "+"
 * - converts a UK-local "0…" number to "+44…" (countryCode is the default
 *   country when the number has no +/00 prefix; '44' = United Kingdom)
 * - anything else is returned as bare digits (dialed locally)
 */
export function toE164(phone: string, countryCode = '44'): string {
  let s = (phone ?? '').trim().replace(/\(0\)/g, '');
  if (!s) return '';
  const plus = s.startsWith('+');
  const digits = s.replace(/\D/g, '');
  if (!digits) return '';
  if (plus) return '+' + digits;
  if (digits.startsWith('00')) return '+' + digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 10) return '+' + countryCode + digits.slice(1);
  return digits;
}

/** tel: href for a phone number, or null when it can't be dialed. */
export function toTelHref(phone: string | null | undefined, countryCode = '44'): string | null {
  if (!phone) return null;
  const e = toE164(phone, countryCode);
  return e ? 'tel:' + e : null;
}
