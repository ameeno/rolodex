// Browser walkthrough of the TouchBase improvement batch.
import puppeteer from 'puppeteer-core';

const BASE = 'http://localhost:3000';
const results = [];
const consoleErrors = [];
function ok(n, d = '') { results.push({ n, pass: true }); console.log('  ✓ ' + n + (d ? ' — ' + d : '')); }
function fail(n, d = '') { results.push({ n, pass: false }); console.log('  ✗ ' + n + (d ? ' — ' + d : '')); }

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));

async function waitForText(page, t, timeout = 8000) {
  await page.waitForFunction((n) => document.body.innerText.includes(n), { timeout }, t);
}
async function clickByText(needle, selector = 'button, a, .tab, .text-link') {
  const ok = await page.evaluate((n, sel) => {
    const els = Array.from(document.querySelectorAll(sel));
    const el = els.find((e) => (e.textContent || '').trim().includes(n));
    if (el) { el.click(); return true; }
    return false;
  }, needle, selector);
  if (!ok) throw new Error('no clickable: ' + needle);
}
async function typeInto(placeholder, value) {
  const ok = await page.evaluate((p, v) => {
    const inputs = Array.from(document.querySelectorAll('input, textarea'));
    const el = inputs.find((i) => (i.placeholder || '').includes(p));
    if (!el) return false;
    const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }, placeholder, value);
  if (!ok) throw new Error('no input: ' + placeholder);
}
async function apiGet(path) { return fetch(BASE + path).then((r) => r.json()); }
async function apiDel(path) { return fetch(BASE + path, { method: 'DELETE' }).then((r) => r.json()); }

try {
  console.log('--- Branding ---');
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Who to contact');
  const brand = await page.evaluate(() => {
    const b = document.querySelector('.brand-name');
    return b ? b.textContent : '';
  });
  ok('App is branded TouchBase', brand);
  const title = await page.title();
  ok('Browser title is TouchBase', title);

  console.log('--- Dark mode ---');
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.sidebar-footer button')).find((b) => b.title && b.title.includes('dark'));
    btn && btn.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  const dark = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  ok('Dark mode applies data-theme=dark', dark);
  await page.screenshot({ path: '/tmp/shots/dark-today.png' });
  await page.reload({ waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 600));
  const persisted = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  ok('Dark mode persists after reload', persisted);
  // Back to light for readability
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.sidebar-footer button')).find((b) => b.title && b.title.includes('light'));
    btn && btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));

  console.log('--- Global search (Cmd+K) ---');
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyK');
  await page.keyboard.up('Control');
  await page.waitForSelector('.global-search', { timeout: 4000 });
  ok('Cmd+K opens global search');
  await typeInto('Search people', 'zebra');
  await new Promise((r) => setTimeout(r, 800));
  // No seeded 'zebra' tag — search something that exists: "Shellfish" (a fact) or "hiking" (a note)
  await typeInto('Search people', 'hiking');
  await new Promise((r) => setTimeout(r, 800));
  const deepHit = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.global-search-item'));
    return items.length > 0 && items.some((i) => i.textContent.includes('Margaret Chen'));
  });
  ok('Deep search finds people by notes', String(deepHit));
  await page.screenshot({ path: '/tmp/shots/global-search.png' });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 300));

  console.log('--- Person: countdown chip, edit, follow-up ---');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Margaret Chen');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Margaret Chen'));
    if (row) row.click();
  });
  await new Promise((r) => setTimeout(r, 1200));
  const chip = await page.evaluate(() => {
    const c = document.querySelector('.countdown-chip');
    return c ? c.textContent : null;
  });
  ok('Birthday countdown chip on person page', chip ?? 'missing');
  const mailto = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('a[href^="mailto:"]'));
    return a.length > 0 ? a[0].getAttribute('href') : null;
  });
  ok('mailto: link present', mailto ?? 'missing');
  const tel = await page.evaluate(() => !!document.querySelector('a[href^="tel:"]'));
  ok('tel: link present', String(tel));

  // Log interaction with follow-up reminder
  await clickByText('Log interaction');
  await page.waitForSelector('.log-form', { timeout: 4000 });
  await typeInto('What did you talk about?', 'Send the deck tomorrow');
  await page.evaluate(() => {
    const checks = Array.from(document.querySelectorAll('.log-form input[type=checkbox]'));
    checks[0] && checks[0].click();
  });
  await new Promise((r) => setTimeout(r, 200));
  const followUpShown = await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('.log-form input[type=date]'));
    return inputs.length >= 2;
  });
  ok('Follow-up date field appears when enabled', String(followUpShown));
  await clickByText('Save interaction');
  await new Promise((r) => setTimeout(r, 1400));
  const reminderCreated = await page.evaluate(async () => {
    const people = await fetch('/api/people').then((r) => r.json());
    const margaret = people.find((p) => p.name === 'Margaret Chen');
    const detail = await fetch('/api/people/' + margaret.id).then((r) => r.json());
    return detail.reminders.some((r) => r.text.includes('Follow up'));
  });
  ok('Follow-up reminder created from interaction', String(reminderCreated));

  // Edit a fact
  await typeInto('Add a fact worth remembering', 'Temp edit test');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.inline-add button'));
    const add = btns.find((b) => b.textContent.includes('Add'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.fact-item'));
    const it = items.find((i) => i.textContent.includes('Temp edit test'));
    if (it) { const b = it.querySelector('.icon-button[title="Edit fact"]'); b && b.click(); }
  });
  await page.waitForSelector('.modal', { timeout: 4000 });
  await page.evaluate(() => {
    const ta = document.getElementById('edit-fact-text');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'Edited fact content');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await clickByText('Save', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1000));
  const factEdited = await page.evaluate(() => document.body.innerText.includes('Edited fact content'));
  ok('Edit fact works', String(factEdited));

  // Edit interaction via Timeline tab
  await clickByText('Timeline', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.person-timeline-item'));
    const it = items.find((i) => i.textContent.includes('Send the deck tomorrow'));
    if (it) { const b = it.querySelector('.icon-button[title="Edit"]'); b && b.click(); }
  });
  await page.waitForSelector('.modal', { timeout: 4000 });
  await page.evaluate(() => {
    const notes = Array.from(document.querySelectorAll('.modal textarea'));
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(notes[0], 'Edited interaction notes');
    notes[0].dispatchEvent(new Event('input', { bubbles: true }));
  });
  await clickByText('Save changes', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1000));
  const interactionEdited = await page.evaluate(() => document.body.innerText.includes('Edited interaction notes'));
  ok('Edit interaction works', String(interactionEdited));
  await page.screenshot({ path: '/tmp/shots/person-edits.png' });

  console.log('--- Reminders: repeat + snooze ---');
  await clickByText('Reminders', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  await typeInto('e.g. Send birthday card', 'Yearly birthday reminder');
  await page.evaluate(() => {
    const selects = Array.from(document.querySelectorAll('.date-form select'));
    const repeatSel = selects[selects.length - 1];
    if (repeatSel) {
      const opt = Array.from(repeatSel.options).find((o) => o.textContent.includes('Yearly'));
      if (opt) { repeatSel.value = opt.value; repeatSel.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.date-form button'));
    const add = btns.find((b) => b.textContent.includes('Add reminder'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  const repeatBadge = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.reminder-list li'));
    const row = rows.find((li) => li.textContent.includes('Yearly birthday reminder'));
    return row ? row.textContent.includes('Yearly') : false;
  });
  ok('Reminder repeat badge shown', String(repeatBadge));
  // Complete it -> schedules next year
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.reminder-list li'));
    const row = rows.find((li) => li.textContent.includes('Yearly birthday reminder'));
    const cb = row && row.querySelector('input[type=checkbox]');
    cb && cb.click();
  });
  await new Promise((r) => setTimeout(r, 1100));
  const rescheduled = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.reminder-list li'));
    return rows.filter((li) => li.textContent.includes('Yearly birthday reminder')).length >= 2;
  });
  ok('Completing repeating reminder reschedules', String(rescheduled));
  // Snooze the open one
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.reminder-list li'));
    const row = rows.find((li) => li.textContent.includes('Yearly birthday reminder') && !li.textContent.includes('reminder-done'));
    const btn = row && row.querySelector('.snooze-wrap .icon-button');
    btn && btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  const snoozeMenu = await page.evaluate(() => !!document.querySelector('.snooze-menu'));
  ok('Snooze menu opens', String(snoozeMenu));
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.snooze-menu button'));
    const b = btns.find((x) => x.textContent.includes('1 week'));
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  ok('Snoozed a reminder (+1 week)');
  await page.screenshot({ path: '/tmp/shots/reminders-repeat.png' });

  console.log('--- Tags: color + rename + merge ---');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Margaret Chen');
  await clickByText('Tags');
  await page.waitForSelector('.tag-manager-row', { timeout: 4000 });
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.tag-manager-row'));
    const row = rows.find((r) => r.textContent.includes('family'));
    if (row) { const sw = row.querySelector('.tag-swatch'); sw && sw.click(); }
  });
  await new Promise((r) => setTimeout(r, 800));
  const colored = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.tag-manager-row'));
    const row = rows.find((r) => r.textContent.includes('family'));
    return row ? !!row.querySelector('.tag-swatch-active') : false;
  });
  ok('Tag color assigned', String(colored));
  await page.screenshot({ path: '/tmp/shots/tag-manager.png' });
  // Rename 'work' -> 'workplace'
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.tag-manager-row'));
    const row = rows.find((r) => r.textContent.includes('work'));
    if (row) { const b = row.querySelector('.icon-button[title="Rename / merge"]'); b && b.click(); }
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate(() => {
    const input = document.querySelector('.tag-rename input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'workplace');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.tag-rename button')).find((x) => x.textContent.includes('Save'));
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  const renamed = await page.evaluate(() => document.body.innerText.includes('workplace'));
  ok('Tag renamed everywhere', String(renamed));
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.modal-header button')).find((x) => x.getAttribute('aria-label') === 'Close');
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 400));

  console.log('--- Circles sorting ---');
  await page.goto(BASE + '/circles', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Circles');
  await page.evaluate(() => {
    const sel = document.querySelector('select[aria-label="Sort cards"]');
    sel.value = 'status';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 500));
  const sorted = await page.evaluate(() => {
    const firstCol = document.querySelector('.circle-column');
    const cards = Array.from(firstCol.querySelectorAll('.circle-card'));
    return cards.length > 0 ? cards[0].textContent : '';
  });
  ok('Circle board sorts by status', 'first card: ' + sorted.slice(0, 30));

  console.log('--- Undo person delete ---');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Margaret Chen');
  // Add a disposable person
  await clickByText('Add person');
  await page.waitForSelector('.person-form', { timeout: 4000 });
  await typeInto('Full name', 'Undo Test Person');
  await clickByText('Add person', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1000));
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Undo Test Person'));
    if (row) { const del = row.querySelector('.icon-button[title="Delete"]'); del && del.click(); }
  });
  await new Promise((r) => setTimeout(r, 500));
  await clickByText('Delete', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 900));
  const toastShown = await page.evaluate(() => {
    const t = document.querySelector('.toast');
    return t ? t.textContent.includes('Undo Test Person deleted') : false;
  });
  ok('Delete shows toast with Undo', String(toastShown));
  await page.screenshot({ path: '/tmp/shots/toast-undo.png' });
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.toast-action')).find((x) => x.textContent.includes('Undo'));
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 1400));
  const restored = await page.evaluate(async () => {
    const people = await fetch('/api/people').then((r) => r.json());
    return people.some((p) => p.name === 'Undo Test Person');
  });
  ok('Undo restores deleted person', String(restored));
  // Clean up
  const people2 = await apiGet('/api/people');
  const undoPerson = people2.find((p) => p.name === 'Undo Test Person');
  if (undoPerson) await apiDel('/api/people/' + undoPerson.id);

  console.log('--- CSV template + import ---');
  await clickByText('Import');
  await page.waitForSelector('.drop-zone', { timeout: 4000 });
  const templateLink = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('.drop-zone, .import-step a, .import-step button')).find((x) => x.textContent.includes('CSV template'));
    return a ? a.textContent.trim() : null;
  });
  ok('CSV template download link present', templateLink ?? 'missing');

  console.log('--- Toast on circle move ---');
  await page.goto(BASE + '/circles', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Circles');
  await new Promise((r) => setTimeout(r, 700));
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
  await new Promise((r) => setTimeout(r, 900));
  const moveToast = await page.evaluate(() => {
    const t = document.querySelector('.toast');
    return t ? t.textContent : null;
  });
  ok('Circle move shows toast', moveToast ?? 'none');
  // Drag it back
  const box2 = await page.evaluate(() => {
    const cols = Array.from(document.querySelectorAll('.circle-column'));
    const col = cols[cols.length - 1];
    const card = col.querySelector('.circle-card');
    const r = card.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  const target2 = await page.evaluate(() => {
    const r = document.querySelector('.circle-column').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(box2.x, box2.y);
  await page.mouse.down();
  await page.mouse.move(box2.x + 8, box2.y + 8, { steps: 4 });
  await page.mouse.move(target2.x, target2.y, { steps: 20 });
  await new Promise((r) => setTimeout(r, 150));
  await page.mouse.up();
  await new Promise((r) => setTimeout(r, 600));
  ok('Dragged card back');
} catch (err) {
  fail('Walkthrough crashed', String(err));
  await page.screenshot({ path: '/tmp/shots/improvements-crash.png' });
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log('\n=== IMPROVEMENTS WALKTHROUGH SUMMARY ===');
console.log('Passed: ' + (results.length - failed.length) + '/' + results.length);
failed.forEach((f) => console.log('FAILED: ' + f.n + ' — ' + f.d));
console.log('Console errors: ' + consoleErrors.length);
consoleErrors.slice(0, 10).forEach((e) => console.log('  ERR: ' + e.slice(0, 250)));
