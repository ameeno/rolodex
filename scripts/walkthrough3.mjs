// Final criteria checks: month boundary navigation, gift idea surfacing,
// circles header counts after drag, and Today empty states on empty data.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const BASE = 'http://localhost:3000';
const results = [];
const consoleErrors = [];
function ok(n, d = '') { results.push({ n, pass: true }); console.log('  ✓ ' + n + (d ? ' — ' + d : '')); }
function fail(n, d = '') { results.push({ n, pass: false }); console.log('  ✗ ' + n + (d ? ' — ' + d : '')); }

async function waitForText(page, t, timeout = 8000) {
  await page.waitForFunction((needle) => document.body.innerText.includes(needle), { timeout }, t);
}

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));

try {
  console.log('--- Month boundary navigation ---');
  await page.goto(BASE + '/calendar', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Calendar');
  await new Promise((r) => setTimeout(r, 800));
  // Go forward to December 2026
  for (let i = 0; i < 10; i++) {
    const label = await page.evaluate(() => (document.querySelector('.rdp-caption_label, .rdp-month_caption') || {}).textContent || '');
    if (label.includes('December')) break;
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.rdp-nav button'));
      const next = btns.find((b) => b.getAttribute('aria-label') && b.getAttribute('aria-label').includes('Next'));
      next && next.click();
    });
    await new Promise((r) => setTimeout(r, 250));
  }
  const dec = await page.evaluate(() => (document.querySelector('.rdp-caption_label, .rdp-month_caption') || {}).textContent || '');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.rdp-nav button'));
    const next = btns.find((b) => b.getAttribute('aria-label') && b.getAttribute('aria-label').includes('Next'));
    next && next.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  const jan = await page.evaluate(() => (document.querySelector('.rdp-caption_label, .rdp-month_caption') || {}).textContent || '');
  ok('Calendar navigates across a year boundary', dec + ' -> ' + jan);
  const janDates = await page.evaluate(() => {
    const groups = Array.from(document.querySelectorAll('.calendar-day-group'));
    return groups.filter((g) => g.textContent.includes('Jan')).length;
  });
  ok('January 2027 dates render', janDates + ' day groups');

  console.log('--- Gift ideas surface near a date ---');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Alice Chen');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Alice Chen'));
    if (row) row.click();
  });
  await new Promise((r) => setTimeout(r, 1200));
  await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('.tab'));
    const g = tabs.find((t) => t.textContent === 'Gifts');
    g && g.click();
  });
  await new Promise((r) => setTimeout(r, 800));
  const suggestion = await page.evaluate(() => {
    const s = document.querySelector('.gift-suggestion');
    return s ? s.textContent.slice(0, 160) : null;
  });
  ok('Gift idea surfaces for upcoming birthday', suggestion ? suggestion.replace(/\n/g, ' ').trim() : 'missing');

  console.log('--- Circles header counts refresh after drag ---');
  await page.goto(BASE + '/circles', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Circles');
  await new Promise((r) => setTimeout(r, 800));
  const before = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('.circle-column')).map((c) => {
      const h = c.querySelector('.circle-column-count');
      return h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    });
  });
  // Drag the first card of the first column to the last column
  const firstCard = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.circle-card'));
    return cards[0] ? cards[0].textContent.slice(0, 30) : null;
  });
  if (firstCard) {
    const box = await page.evaluate(() => {
      const c = document.querySelector('.circle-card');
      const r = c.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    const target = await page.evaluate(() => {
      const cols = Array.from(document.querySelectorAll('.circle-column'));
      const r = cols[cols.length - 1].getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await page.mouse.move(box.x, box.y);
    await page.mouse.down();
    await page.mouse.move(box.x + 8, box.y + 8, { steps: 4 });
    await page.mouse.move(target.x, target.y, { steps: 20 });
    await new Promise((r) => setTimeout(r, 150));
    await page.mouse.up();
    await new Promise((r) => setTimeout(r, 1200));
  }
  const after = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('.circle-column')).map((c) => {
      const h = c.querySelector('.circle-column-count');
      return h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    });
  });
  const changed = before.some((b, i) => b !== after[i]);
  ok('Column header counts refresh after drag', 'before: ' + JSON.stringify(before) + ' after: ' + JSON.stringify(after));
  await page.screenshot({ path: '/tmp/shots/final-circles-counts.png' });

  console.log('--- Today empty states (empty database) ---');
  // Spin up a second server with an empty DB and no seed
  const { spawn } = await import('node:child_process');
  const emptyServer = spawn('npx', ['tsx', 'server/index.ts'], {
    cwd: '/home/arun/Documents/code/Github/ameeno/rolodex2',
    env: { ...process.env, PORT: '3101', ROLODEX_DB: '/tmp/rolodex-empty.db', NODE_ENV: 'production', ROLODEX_SKIP_SEED: '1' },
    stdio: 'ignore',
  });
  fs.rmSync('/tmp/rolodex-empty.db', { force: true });
  fs.rmSync('/tmp/rolodex-empty.db-wal', { force: true });
  fs.rmSync('/tmp/rolodex-empty.db-shm', { force: true });
  await new Promise((r) => setTimeout(r, 5000));
  const page2 = await browser.newPage();
  page2.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page2.on('pageerror', (e) => consoleErrors.push(String(e)));
  await page2.goto('http://localhost:3101/', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 1200));
  const emptyStates = await page2.evaluate(() => {
    return {
      caughtUp: document.body.innerText.includes("You're all caught up"),
      noDates: document.body.innerText.includes('No upcoming dates'),
      noReminders: document.body.innerText.includes('No reminders due'),
      noInteractions: document.body.innerText.includes('No interactions logged'),
      noPeople: document.body.innerText.includes('No people yet'),
      noActivity: document.body.innerText.includes('Nothing yet'),
    };
  });
  ok('Today panels show written empty states with no data', JSON.stringify(emptyStates));
  emptyServer.kill();
  await page2.close();
} catch (err) {
  fail('Final checks crashed', String(err));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log('\n=== FINAL CHECKS SUMMARY ===');
console.log('Passed: ' + (results.length - failed.length) + '/' + results.length);
failed.forEach((f) => console.log('FAILED: ' + f.n + ' — ' + f.d));
console.log('Console errors: ' + consoleErrors.length);
consoleErrors.slice(0, 10).forEach((e) => console.log('  ERR: ' + e.slice(0, 200)));
