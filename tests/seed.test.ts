// Seed data verification: the first-launch sample data must satisfy every
// "already populated" requirement in Phase 1.

import { describe, it, expect, beforeEach } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../server/db';
import { seedIfEmpty } from '../server/seed';
import { getPersonDetail, listPersonSummaries } from '../server/enrich';
import { addDaysISO, nextOccurrence, todayISO } from '../shared/logic';
import { countPeople } from '../server/repo';

let db: DatabaseSync;

beforeEach(() => {
  db = openDb(':memory:');
  seedIfEmpty(db);
});

describe('seed data', () => {
  it('has at least 30 people with every circle non-empty', () => {
    const people = listPersonSummaries(db, {});
    expect(people.length).toBeGreaterThanOrEqual(30);
    for (const circle of ['inner', 'close', 'wider', 'distant']) {
      expect(people.filter((p) => p.circle === circle).length).toBeGreaterThan(0);
    }
  });

  it('gives every person a photo or initials fallback', () => {
    const people = listPersonSummaries(db, {});
    for (const p of people) {
      expect(p.name.trim().length).toBeGreaterThan(0);
      if (!p.hasPhoto) {
        // initials fallback is a client-side concern; just require a name.
        expect(p.name.length).toBeGreaterThan(0);
      }
    }
    // And at least some have stored photos (the pipeline works).
    expect(people.filter((p) => p.hasPhoto).length).toBeGreaterThan(0);
  });

  it('has at least one birthday in each of the next three months', () => {
    const people = listPersonSummaries(db, {});
    const today = todayISO();
    const months: Set<string> = new Set();
    for (const p of people) {
      const detail = getPersonDetail(db, p.id)!;
      for (const d of detail.importantDates.filter((x) => x.type === 'birthday')) {
        const occ = nextOccurrence(d.month, d.day, d.year, today);
        const days = Math.round((new Date(occ.date).getTime() - new Date(today).getTime()) / 86400000);
        if (days >= 0 && days <= 92) {
          months.add(occ.date.slice(0, 7));
        }
      }
    }
    // At least three distinct months within the next three calendar months.
    expect(months.size).toBeGreaterThanOrEqual(3);
  });

  it('has interactions going back at least a year', () => {
    const people = listPersonSummaries(db, {});
    const aYearAgo = addDaysISO(todayISO(), -365);
    let found = 0;
    for (const p of people) {
      const detail = getPersonDetail(db, p.id)!;
      if (detail.interactions.some((i) => i.date <= aYearAgo)) found += 1;
    }
    expect(found).toBeGreaterThan(0);
    // Everyone has been contacted at least once.
    for (const p of people) {
      expect(p.lastContacted).not.toBeNull();
    }
  });

  it('contains at least one of every other thing the app remembers', () => {
    const people = listPersonSummaries(db, {});
    const details = people.map((p) => getPersonDetail(db, p.id)!);

    const anyOf = (fn: (d: any) => number) => details.some((d) => fn(d) > 0);

    // Interactions of every type
    for (const t of ['call', 'message', 'email', 'meetup', 'other']) {
      expect(anyOf((d) => d.interactions.filter((i: any) => i.type === t).length)).toBe(true);
    }
    // Important dates of every type
    for (const t of ['birthday', 'anniversary', 'work_anniversary', 'child_birthday', 'other']) {
      expect(anyOf((d) => d.importantDates.filter((x: any) => x.type === t).length)).toBe(true);
    }
    // Facts, news, reminders (done + open), gifts (idea/given/received)
    expect(anyOf((d) => d.facts.length)).toBe(true);
    expect(anyOf((d) => d.news.length)).toBe(true);
    expect(anyOf((d) => d.reminders.filter((r: any) => !r.done).length)).toBe(true);
    expect(anyOf((d) => d.reminders.filter((r: any) => r.done).length)).toBe(true);
    for (const s of ['idea', 'given', 'received']) {
      expect(anyOf((d) => d.gifts.filter((g: any) => g.status === s).length)).toBe(true);
    }
    // Connections of every label
    for (const l of ['partner', 'parent', 'child', 'sibling', 'colleague', 'introduced']) {
      const conns = details.flatMap((d) => d.connections.filter((c: any) => c.label === l || c.relation === l));
      expect(conns.length).toBeGreaterThan(0);
    }
    // Tags exist
    expect(anyOf((d) => d.tags.length)).toBe(true);
    // Snoozed, opt-out and cadence override all represented
    expect(people.some((p) => p.snoozeUntil && p.snoozeUntil > todayISO())).toBe(true);
    expect(people.some((p) => !p.checkinsEnabled)).toBe(true);
    expect(people.some((p) => p.cadenceOverrideDays != null)).toBe(true);
  });

  it('seeding is idempotent', () => {
    expect(seedIfEmpty(db)).toBe(false);
    expect(countPeople(db)).toBeGreaterThanOrEqual(30);
  });
});
