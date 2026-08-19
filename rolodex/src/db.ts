import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'rolodex.db');

export interface Person {
  id: string;
  name: string;
  photo?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  company?: string;
  city?: string;
  timeZone?: string;
  circle: 'inner' | 'close' | 'wider' | 'distant';
  cadenceMonths?: number | null;
  checkInsEnabled: boolean;
  snoozeUntil?: string | null;
  metWhere?: string;
  metWhen?: string;
  notes?: string;
  tags?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Interaction {
  id: string;
  personId: string;
  type: 'call' | 'message' | 'email' | 'met_up' | 'other';
  date: string;
  notes?: string;
  createdAt: string;
}

export interface ImportantDate {
  id: string;
  personId: string;
  type: 'birthday' | 'anniversary' | 'work_anniversary' | 'child_birthday' | 'other';
  month: number;
  day: number;
  year?: number | null;
  label?: string;
  createdAt: string;
}

export interface Fact {
  id: string;
  personId: string;
  content: string;
  createdAt: string;
}

export interface News {
  id: string;
  personId: string;
  content: string;
  date: string;
  createdAt: string;
}

export interface Reminder {
  id: string;
  personId: string;
  content: string;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

export interface Gift {
  id: string;
  personId: string;
  type: 'idea' | 'given' | 'received';
  description: string;
  occasion?: string;
  date?: string | null;
  createdAt: string;
}

export interface Connection {
  id: string;
  personId1: string;
  personId2: string;
  relationship: string;
  createdAt: string;
}

class RolodexDB {
  private db: Database.Database;

  constructor() {
    this.db = new Database(DB_PATH);
    this.db.pragma('journal_mode = WAL');
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS people (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        photo TEXT,
        email TEXT,
        phone TEXT,
        job_title TEXT,
        company TEXT,
        city TEXT,
        time_zone TEXT,
        circle TEXT NOT NULL DEFAULT 'distant',
        cadence_months INTEGER,
        check_ins_enabled INTEGER NOT NULL DEFAULT 1,
        snooze_until TEXT,
        met_where TEXT,
        met_when TEXT,
        notes TEXT,
        tags TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS interactions (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        type TEXT NOT NULL,
        date TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS important_dates (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        type TEXT NOT NULL,
        month INTEGER NOT NULL,
        day INTEGER NOT NULL,
        year INTEGER,
        label TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS facts (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS news (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        content TEXT NOT NULL,
        date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        content TEXT NOT NULL,
        due_date TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS gifts (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        type TEXT NOT NULL,
        description TEXT NOT NULL,
        occasion TEXT,
        date TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS connections (
        id TEXT PRIMARY KEY,
        person_id1 TEXT NOT NULL,
        person_id2 TEXT NOT NULL,
        relationship TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (person_id1) REFERENCES people(id) ON DELETE CASCADE,
        FOREIGN KEY (person_id2) REFERENCES people(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_interactions_person ON interactions(person_id);
      CREATE INDEX IF NOT EXISTS idx_important_dates_person ON important_dates(person_id);
      CREATE INDEX IF NOT EXISTS idx_facts_person ON facts(person_id);
      CREATE INDEX IF NOT EXISTS idx_news_person ON news(person_id);
      CREATE INDEX IF NOT EXISTS idx_reminders_person ON reminders(person_id);
      CREATE INDEX IF NOT EXISTS idx_gifts_person ON gifts(person_id);
      CREATE INDEX IF NOT EXISTS idx_connections_person1 ON connections(person_id1);
      CREATE INDEX IF NOT EXISTS idx_connections_person2 ON connections(person_id2);
    `);
  }

  // People CRUD
  getAllPeople(): Person[] {
    const stmt = this.db.prepare('SELECT * FROM people ORDER BY name');
    return stmt.all() as Person[];
  }

  getPerson(id: string): Person | undefined {
    const stmt = this.db.prepare('SELECT * FROM people WHERE id = ?');
    return stmt.get(id) as Person | undefined;
  }

  createPerson(data: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>): Person {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO people (id, name, photo, email, phone, job_title, company, city, time_zone, circle, cadence_months, check_ins_enabled, snooze_until, met_where, met_when, notes, tags, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id, data.name, data.photo || null, data.email || null, data.phone || null,
      data.jobTitle || null, data.company || null, data.city || null, data.timeZone || null,
      data.circle, data.cadenceMonths ?? null, data.checkInsEnabled ? 1 : 0,
      data.snoozeUntil || null, data.metWhere || null, data.metWhen || null,
      data.notes || null, data.tags || null, now, now
    );
    return { ...data, id, createdAt: now, updatedAt: now };
  }

  updatePerson(id: string, data: Partial<Omit<Person, 'id' | 'createdAt' | 'updatedAt'>>): Person {
    const now = new Date().toISOString();
    const fields: string[] = [];
    const values: any[] = [];
    
    Object.entries(data).forEach(([key, value]) => {
      if (key === 'checkInsEnabled') {
        fields.push('check_ins_enabled = ?');
        values.push(value ? 1 : 0);
      } else if (key === 'jobTitle') {
        fields.push('job_title = ?');
        values.push(value);
      } else if (key === 'timeZone') {
        fields.push('time_zone = ?');
        values.push(value);
      } else if (key === 'snoozeUntil') {
        fields.push('snooze_until = ?');
        values.push(value);
      } else if (key === 'cadenceMonths') {
        fields.push('cadence_months = ?');
        values.push(value);
      } else if (key !== 'id' && key !== 'createdAt' && key !== 'updatedAt') {
        const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        fields.push(`${snakeKey} = ?`);
        values.push(value);
      }
    });
    
    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);
    
    const stmt = this.db.prepare(`UPDATE people SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    return this.getPerson(id)!;
  }

  deletePerson(id: string): void {
    const stmt = this.db.prepare('DELETE FROM people WHERE id = ?');
    stmt.run(id);
  }

  searchPeople(query: string): Person[] {
    const stmt = this.db.prepare(`
      SELECT * FROM people 
      WHERE name LIKE ? OR email LIKE ? OR company LIKE ?
      ORDER BY name
    `);
    const searchPattern = `%${query}%`;
    return stmt.all(searchPattern, searchPattern, searchPattern) as Person[];
  }

  filterByCircle(circle: string): Person[] {
    const stmt = this.db.prepare('SELECT * FROM people WHERE circle = ? ORDER BY name');
    return stmt.all(circle) as Person[];
  }

  filterByTag(tag: string): Person[] {
    const stmt = this.db.prepare(`
      SELECT * FROM people 
      WHERE tags LIKE ?
      ORDER BY name
    `);
    return stmt.all(`%${tag}%`) as Person[];
  }

  // Interactions CRUD
  getInteractions(personId: string): Interaction[] {
    const stmt = this.db.prepare('SELECT * FROM interactions WHERE person_id = ? ORDER BY date DESC');
    return stmt.all(personId) as Interaction[];
  }

  getLatestInteraction(personId: string): Interaction | undefined {
    const stmt = this.db.prepare('SELECT * FROM interactions WHERE person_id = ? ORDER BY date DESC LIMIT 1');
    return stmt.get(personId) as Interaction | undefined;
  }

  createInteraction(data: Omit<Interaction, 'id' | 'createdAt'>): Interaction {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO interactions (id, person_id, type, date, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.personId, data.type, data.date, data.notes || null, now);
    return { ...data, id, createdAt: now };
  }

  deleteInteraction(id: string): void {
    const stmt = this.db.prepare('DELETE FROM interactions WHERE id = ?');
    stmt.run(id);
  }

  // Important Dates CRUD
  getImportantDates(personId: string): ImportantDate[] {
    const stmt = this.db.prepare('SELECT * FROM important_dates WHERE person_id = ? ORDER BY month, day');
    return stmt.all(personId) as ImportantDate[];
  }

  createImportantDate(data: Omit<ImportantDate, 'id' | 'createdAt'>): ImportantDate {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO important_dates (id, person_id, type, month, day, year, label, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.personId, data.type, data.month, data.day, data.year ?? null, data.label || null, now);
    return { ...data, id, createdAt: now };
  }

  deleteImportantDate(id: string): void {
    const stmt = this.db.prepare('DELETE FROM important_dates WHERE id = ?');
    stmt.run(id);
  }

  // Facts CRUD
  getFacts(personId: string): Fact[] {
    const stmt = this.db.prepare('SELECT * FROM facts WHERE person_id = ? ORDER BY created_at DESC');
    return stmt.all(personId) as Fact[];
  }

  createFact(data: Omit<Fact, 'id' | 'createdAt'>): Fact {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO facts (id, person_id, content, created_at)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(id, data.personId, data.content, now);
    return { ...data, id, createdAt: now };
  }

  deleteFact(id: string): void {
    const stmt = this.db.prepare('DELETE FROM facts WHERE id = ?');
    stmt.run(id);
  }

  // News CRUD
  getNews(personId: string): News[] {
    const stmt = this.db.prepare('SELECT * FROM news WHERE person_id = ? ORDER BY date DESC');
    return stmt.all(personId) as News[];
  }

  getLatestNews(personId: string): News | undefined {
    const stmt = this.db.prepare('SELECT * FROM news WHERE person_id = ? ORDER BY date DESC LIMIT 1');
    return stmt.get(personId) as News | undefined;
  }

  createNews(data: Omit<News, 'id' | 'createdAt'>): News {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO news (id, person_id, content, date, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.personId, data.content, data.date, now);
    return { ...data, id, createdAt: now };
  }

  deleteNews(id: string): void {
    const stmt = this.db.prepare('DELETE FROM news WHERE id = ?');
    stmt.run(id);
  }

  // Reminders CRUD
  getReminders(personId: string): Reminder[] {
    const stmt = this.db.prepare('SELECT * FROM reminders WHERE person_id = ? ORDER BY due_date');
    return stmt.all(personId) as Reminder[];
  }

  createReminder(data: Omit<Reminder, 'id' | 'createdAt'>): Reminder {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO reminders (id, person_id, content, due_date, completed, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.personId, data.content, data.dueDate, data.completed ? 1 : 0, now);
    return { ...data, id, createdAt: now };
  }

  toggleReminder(id: string): Reminder {
    const reminder = this.db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as Reminder;
    const stmt = this.db.prepare('UPDATE reminders SET completed = ? WHERE id = ?');
    stmt.run(reminder.completed ? 0 : 1, id);
    return this.db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as Reminder;
  }

  deleteReminder(id: string): void {
    const stmt = this.db.prepare('DELETE FROM reminders WHERE id = ?');
    stmt.run(id);
  }

  // Gifts CRUD
  getGifts(personId: string): Gift[] {
    const stmt = this.db.prepare('SELECT * FROM gifts WHERE person_id = ? ORDER BY date DESC');
    return stmt.all(personId) as Gift[];
  }

  createGift(data: Omit<Gift, 'id' | 'createdAt'>): Gift {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO gifts (id, person_id, type, description, occasion, date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.personId, data.type, data.description, data.occasion || null, data.date || null, now);
    return { ...data, id, createdAt: now };
  }

  deleteGift(id: string): void {
    const stmt = this.db.prepare('DELETE FROM gifts WHERE id = ?');
    stmt.run(id);
  }

  // Connections CRUD
  getConnections(personId: string): Connection[] {
    const stmt = this.db.prepare(`
      SELECT * FROM connections 
      WHERE person_id1 = ? OR person_id2 = ?
    `);
    return stmt.all(personId, personId) as Connection[];
  }

  createConnection(data: Omit<Connection, 'id' | 'createdAt'>): Connection {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO connections (id, person_id1, person_id2, relationship, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.personId1, data.personId2, data.relationship, now);
    return { ...data, id, createdAt: now };
  }

  deleteConnection(id: string): void {
    const stmt = this.db.prepare('DELETE FROM connections WHERE id = ?');
    stmt.run(id);
  }

  // Timeline - all activity across everyone
  getTimeline(limit?: number): Array<{
    type: 'interaction' | 'news' | 'reminder';
    id: string;
    personId: string;
    personName: string;
    date: string;
    content: string;
  }> {
    const interactions = this.db.prepare(`
      SELECT i.id, i.person_id, i.date, i.notes as content, p.name as person_name, 'interaction' as type
      FROM interactions i
      JOIN people p ON i.person_id = p.id
      ORDER BY i.date DESC
      LIMIT ${limit || 50}
    `).all() as any[];

    const news = this.db.prepare(`
      SELECT n.id, n.person_id, n.date, n.content, p.name as person_name, 'news' as type
      FROM news n
      JOIN people p ON n.person_id = p.id
      ORDER BY n.date DESC
      LIMIT ${limit || 50}
    `).all() as any[];

    const reminders = this.db.prepare(`
      SELECT r.id, r.person_id, r.due_date as date, r.content, p.name as person_name, 'reminder' as type
      FROM reminders r
      JOIN people p ON r.person_id = p.id
      WHERE r.completed = 1
      ORDER BY r.due_date DESC
      LIMIT ${limit || 50}
    `).all() as any[];

    const all = [...interactions, ...news, ...reminders];
    return all
      .map(item => ({
        type: item.type as 'interaction' | 'news' | 'reminder',
        id: item.id,
        personId: item.person_id,
        personName: item.person_name,
        date: item.date,
        content: item.content
      }))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, limit || 50);
  }

  close() {
    this.db.close();
  }
}

export const db = new RolodexDB();
export default db;
