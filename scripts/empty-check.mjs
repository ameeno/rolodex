// Empty-state verification against a truly empty database.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

// Kill anything on 3101 first
try { execSync("lsof -ti:3101 | xargs -r kill -9", { shell: '/bin/bash' }); } catch {}
await new Promise((r) => setTimeout(r, 1000));

fs.rmSync('/tmp/rolodex-empty.db', { force: true });
fs.rmSync('/tmp/rolodex-empty.db-wal', { force: true });
fs.rmSync('/tmp/rolodex-empty.db-shm', { force: true });

const { spawn } = await import('node:child_process');
const server = spawn('npx', ['tsx', 'server/index.ts'], {
  cwd: '/home/arun/Documents/code/Github/ameeno/rolodex2',
  env: { ...process.env, PORT: '3101', ROLODEX_DB: '/tmp/rolodex-empty.db', NODE_ENV: 'production', ROLODEX_SKIP_SEED: '1' },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 6000));

const health = await fetch('http://localhost:3101/api/health').then((r) => r.json()).catch((e) => ({ error: String(e) }));
console.log('empty server health:', JSON.stringify(health));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://localhost:3101/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1500));
const today = await page.evaluate(() => document.body.innerText);
const checks = {
  caughtUp: today.includes("You're all caught up"),
  noUpcoming: today.includes('No upcoming dates'),
  noReminders: today.includes('No reminders due'),
  noInteractions: today.includes('No interactions logged'),
  noPeopleCircle: today.includes('No people yet'),
  noActivity: today.includes('Nothing yet'),
  chartsEmpty: today.includes('No interactions logged') && today.includes('No people yet'),
};
console.log('Today empty states:', JSON.stringify(checks));
await page.screenshot({ path: '/tmp/shots/empty-today.png' });

await page.goto('http://localhost:3101/people', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1200));
const peopleEmpty = await page.evaluate(() => document.body.innerText.includes('No people yet'));
console.log('People empty state:', peopleEmpty);
await page.screenshot({ path: '/tmp/shots/empty-people.png' });

await browser.close();
server.kill();
console.log('Console errors on empty DB:', errors.length);
errors.slice(0, 5).forEach((e) => console.log('  ERR: ' + e.slice(0, 200)));
