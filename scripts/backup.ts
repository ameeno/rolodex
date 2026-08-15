// TouchBase backup: writes a consistent snapshot of the local database.
// Usage: npm run backup  (or: node scripts/backup.ts)
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, copyFileSync, existsSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const dbPath = process.env.TOUCHBASE_DB ?? path.resolve(cwd, 'data', 'touchbase.db');
if (!existsSync(dbPath)) {
  console.error('No database found at ' + dbPath + ' — start the app once first (npm start).');
  process.exit(1);
}

// Checkpoint the WAL so the .db file alone is complete and consistent.
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
db.close();

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backupDir = path.resolve(cwd, 'backups');
mkdirSync(backupDir, { recursive: true });
const target = path.join(backupDir, 'touchbase-' + stamp + '.db');
copyFileSync(dbPath, target);
rmSync(dbPath + '-wal', { force: true });
rmSync(dbPath + '-shm', { force: true });
console.log('Backup written: ' + target);
console.log('Size: ' + Math.round(statSync(target).size / 1024) + ' KB');