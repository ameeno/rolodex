// SQLite setup: schema and connection factory. Uses Node's built-in sqlite
// module (node:sqlite) so there are no native compilation steps.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  job_title TEXT,
  company TEXT,
  city TEXT,
  timezone TEXT,
  circle TEXT NOT NULL DEFAULT 'close' CHECK (circle IN ('inner','close','wider','distant')),
  cadence_override_days INTEGER,
  checkins_enabled INTEGER NOT NULL DEFAULT 1,
  snooze_until TEXT,
  met_where TEXT,
  met_when TEXT,
  notes TEXT,
  photo BLOB,
  photo_type TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (person_id, tag)
);

CREATE TABLE IF NOT EXISTS interactions (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('call','message','email','meetup','other')),
  date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_interactions_person ON interactions(person_id);
CREATE INDEX IF NOT EXISTS idx_interactions_date ON interactions(date);

CREATE TABLE IF NOT EXISTS important_dates (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('birthday','anniversary','work_anniversary','child_birthday','other')),
  label TEXT,
  month INTEGER NOT NULL,
  day INTEGER NOT NULL,
  year INTEGER,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dates_person ON important_dates(person_id);

CREATE TABLE IF NOT EXISTS facts (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_facts_person ON facts(person_id);

CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_news_person ON news(person_id);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  due_date TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  repeat TEXT NOT NULL DEFAULT 'none' CHECK (repeat IN ('none','weekly','monthly','yearly')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reminders_person ON reminders(person_id);
CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(due_date);

CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY,
  person_a TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  person_b TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (label IN ('partner','parent','child','sibling','colleague','introduced')),
  created_at TEXT NOT NULL,
  CHECK (person_a <> person_b),
  UNIQUE (person_a, person_b)
);

CREATE INDEX IF NOT EXISTS idx_connections_a ON connections(person_a);
CREATE INDEX IF NOT EXISTS idx_connections_b ON connections(person_b);

CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('idea','given','received')),
  description TEXT NOT NULL,
  occasion TEXT,
  date TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gifts_person ON gifts(person_id);

CREATE TABLE IF NOT EXISTS tag_colors (
  tag TEXT PRIMARY KEY,
  color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trash (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

export function openDb(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Tiny migrations for databases created before a column/table existed. */
function migrate(db: DatabaseSync): void {
  const cols = db.prepare("PRAGMA table_info(reminders)").all() as any[];
  if (!cols.some((c: any) => c.name === 'repeat')) {
    db.exec("ALTER TABLE reminders ADD COLUMN repeat TEXT NOT NULL DEFAULT 'none'");
  }
}
