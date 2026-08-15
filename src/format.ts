// Date and display formatting helpers.
import { format, formatDistanceToNowStrict, parseISO } from 'date-fns';

export function todayISO(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// UK-style day-first dates: "15 Aug 2026", "15 Aug".
export function formatDate(iso: string): string {
  if (!iso) return '';
  const d = parseISO(iso);
  return isNaN(d.getTime()) ? iso : format(d, 'd MMM yyyy');
}

export function formatDateShort(iso: string): string {
  if (!iso) return '';
  const d = parseISO(iso);
  return isNaN(d.getTime()) ? iso : format(d, 'd MMM');
}

/** Human-friendly relative date: Today, Yesterday, '3 days ago', or a date. */
export function relativeDate(iso: string | null): string {
  if (!iso) return '—';
  const today = todayISO();
  if (iso === today) return 'Today';
  const d = parseISO(iso);
  if (isNaN(d.getTime())) return iso;
  return formatDistanceToNowStrict(d, { addSuffix: true });
}

/** 'Contacted 12 days ago' style text used on cards. */
export function lastContactedText(iso: string | null): string {
  if (!iso) return 'Never contacted';
  const today = todayISO();
  if (iso === today) return 'Contacted today';
  const diff = daysBetween(iso, today);
  if (diff === 1) return 'Contacted yesterday';
  if (diff < 30) return 'Contacted ' + diff + ' days ago';
  return 'Last contact ' + formatDateShort(iso);
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00Z').getTime();
  const db = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((db - da) / 86400000);
}

export function formatAgeText(age: number | null, isMilestone: boolean): string | null {
  if (age == null) return null;
  return isMilestone ? 'Turns ' + age + ' this year' : 'Age ' + age;
}
