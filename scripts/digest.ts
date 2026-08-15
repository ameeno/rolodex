// TouchBase daily/weekly digest — the way the app keeps you in the loop even
// when you haven't opened it. Prints a summary to stdout and, when SMTP is
// configured, emails it too.
//
// Usage:  npm run digest
//
// Email configuration (optional) via environment variables:
//   TOUCHBASE_SMTP_HOST, TOUCHBASE_SMTP_PORT, TOUCHBASE_SMTP_USER,
//   TOUCHBASE_SMTP_PASS, TOUCHBASE_SMTP_FROM, TOUCHBASE_DIGEST_TO (comma separated)
//
// Schedule it with your OS (cron / launchd / Task Scheduler), e.g. daily at 8am:
//   0 8 * * * cd /path/to/touchbase && npm run digest

import { openDb } from '../server/db';
import {
  addDaysISO,
  daysBetweenISO,
  effectiveCadenceDays,
  nextOccurrence,
  todayISO,
} from '../shared/logic';
import { getPersonDetail, listPersonSummaries } from '../server/enrich';
import { listAllReminders } from '../server/repo';
import path from 'node:path';
import nodemailer from 'nodemailer';

function relative(iso: string | null, today: string): string {
  if (!iso) return 'never';
  const d = daysBetweenISO(iso, today);
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  return d + ' days ago';
}

function buildDigest(): string {
  const dbPath = process.env.TOUCHBASE_DB ?? path.resolve(process.cwd(), 'data', 'touchbase.db');
  const db = openDb(dbPath);
  const today = todayISO();
  const people = listPersonSummaries(db, {});

  const lines: string[] = [];
  const add = (s = '') => lines.push(s);

  add('==============================================');
  add('  TouchBase — ' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }));
  add('==============================================');
  add();

  // Who to contact
  const due = people
    .filter((p) => p.checkinStatus === 'overdue' || p.checkinStatus === 'due_soon')
    .sort((a, b) => (a.checkinStatus === b.checkinStatus ? 0 : a.checkinStatus === 'overdue' ? -1 : 1));
  add('WHO TO CONTACT (' + due.length + ')');
  if (due.length === 0) {
    add('  You are all caught up. Nice.');
  } else {
    for (const p of due) {
      const cadence = effectiveCadenceDays(p.circle, p.cadenceOverrideDays);
      const last = p.lastContacted ? relative(p.lastContacted, today) : 'never';
      add(
        '  ' +
          (p.checkinStatus === 'overdue' ? '[OVERDUE] ' : '[due] ') +
          p.name +
          ' — last contact ' +
          last +
          (p.lastContacted ? ' (circle: ' + p.circle + ', ' + cadence + 'd)' : ''),
      );
    }
  }
  add();

  // Upcoming dates
  const upcoming: any[] = [];
  for (const p of people) {
    const detail = getPersonDetail(db, p.id);
    if (!detail) continue;
    for (const d of detail.importantDates) {
      const occ = nextOccurrence(d.month, d.day, d.year, today);
      const inDays = daysBetweenISO(today, occ.date);
      if (inDays >= 0 && inDays <= 30) upcoming.push({ p, d, occ, inDays });
    }
  }
  upcoming.sort((a, b) => a.inDays - b.inDays);
  add('UPCOMING DATES (next 30 days)');
  if (upcoming.length === 0) add('  Nothing coming up.');
  for (const u of upcoming) {
    const what = u.d.type === 'birthday' ? 'birthday' : u.d.label ?? u.d.type.replace('_', ' ');
    add(
      '  ' +
        u.p.name +
        ' birthday — ' +
        (u.inDays === 0 ? 'today!' : 'in ' + u.inDays + ' day' + (u.inDays === 1 ? '' : 's')) +
        (u.occ.age != null ? ' (turns ' + u.occ.age + (u.occ.isMilestone ? ' — milestone!' : '') + ')' : ''),
    );
  }
  add();

  // Reminders
  const reminders = listAllReminders(db).filter((r) => !r.done && r.dueDate <= addDaysISO(today, 7));
  reminders.sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  add('REMINDERS DUE');
  if (reminders.length === 0) add('  No reminders due.');
  for (const r of reminders) {
    const diff = daysBetweenISO(r.dueDate, today);
    const when = diff < 0 ? 'overdue by ' + -diff + 'd' : diff === 0 ? 'due today' : 'due in ' + diff + 'd';
    add('  [' + when + '] ' + r.text);
  }
  add();
  add('Open TouchBase to log interactions, add news, and see the full picture.');
  return lines.join('\n');
}

async function sendEmail(text: string): Promise<boolean> {
  const host = process.env.TOUCHBASE_SMTP_HOST;
  const user = process.env.TOUCHBASE_SMTP_USER;
  const pass = process.env.TOUCHBASE_SMTP_PASS;
  const to = process.env.TOUCHBASE_DIGEST_TO;
  if (!host || !user || !pass || !to) return false;
  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.TOUCHBASE_SMTP_PORT ?? 587),
    secure: process.env.TOUCHBASE_SMTP_SECURE === '1',
    auth: { user, pass },
  });
  await transporter.sendMail({
    from: process.env.TOUCHBASE_SMTP_FROM ?? user,
    to: to.split(',').map((s) => s.trim()),
    subject: 'TouchBase — ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
    text,
  });
  return true;
}

const text = buildDigest();
console.log(text);
const sent = await sendEmail(text);
if (sent) console.log('\nEmail digest sent.');
else if (process.env.TOUCHBASE_SMTP_HOST) console.log('\nSMTP configured but incomplete — check TOUCHBASE_SMTP_USER/PASS and TOUCHBASE_DIGEST_TO.');
