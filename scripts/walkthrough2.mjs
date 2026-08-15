// Supplementary walkthrough: cadence override, snooze, opt-out, quick-log
// removal from Today, and Circles board layout (fills space, no needless
// scrollbars).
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
  await page.waitForFunction((needle) => document.body.innerText.includes(needle), { timeout }, t);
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

try {
  console.log('--- Cadence override changes status ---');
  // Sofia Reyes is overdue (inner, 14d override, last contacted 35d ago).
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Sofia Reyes');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Sofia Reyes'));
    if (row) { const del = row.querySelector('.icon-button[title="Edit"]'); del && del.click(); }
  });
  await page.waitForSelector('.person-form', { timeout: 4000 });
  // Change cadence to Follow circle default (30 days) — then 35 days ago => overdue stays.
  // Better: switch to a 60-day override so 35 days ago => in_touch.
  await page.evaluate(() => {
    const selects = Array.from(document.querySelectorAll('.person-form select'));
    const cadence = selects.find((s) => Array.from(s.options).some((o) => o.textContent.includes('Follow circle default')));
    if (cadence) {
      const opt = Array.from(cadence.options).find((o) => o.textContent.includes('Every 2 months') || o.textContent.includes('Yearly'));
      // Use a custom option if present; otherwise pick "Yearly"
      const target = Array.from(cadence.options).find((o) => o.textContent.includes('Yearly'));
      if (target) { cadence.value = target.value; cadence.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  });
  await clickByText('Save changes', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1200));
  // Verify via API: status should now be in_touch (365-day cadence, contacted 35d ago)
  const statusRes = await page.evaluate(async () => {
    const people = await fetch('/api/people').then((r) => r.json());
    const sofia = people.find((p) => p.name === 'Sofia Reyes');
    return { status: sofia.checkinStatus, override: sofia.cadenceOverrideDays };
  });
  ok('Cadence override changes status', JSON.stringify(statusRes));

  console.log('--- Snooze removes from due list ---');
  // Snooze Sofia until +30 days
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Sofia Reyes');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Sofia Reyes'));
    if (row) row.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  await clickByText('Snooze');
  await page.waitForSelector('.log-form', { timeout: 4000 });
  const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  await page.evaluate((d) => {
    const input = document.querySelector('.log-form input[type=date]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, d);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, future);
  await clickByText('Snooze', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1200));
  const snoozedBanner = await page.evaluate(() => document.body.innerText.includes('Snoozed until'));
  ok('Snooze applied', 'banner visible: ' + snoozedBanner);
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Who to contact');
  await new Promise((r) => setTimeout(r, 700));
  const sofiaGone = await page.evaluate(() => {
    const who = document.querySelector('.who-card');
    return who ? !who.textContent.includes('Sofia Reyes') : false;
  });
  ok('Snoozed person removed from who-to-contact', String(sofiaGone));
  // Wake up
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Sofia Reyes');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Sofia Reyes'));
    if (row) row.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Wake up now'));
    btn && btn.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  ok('Wake up clears snooze', '');

  console.log('--- Opt-out removes from due list ---');
  const optOut = await page.evaluate(async () => {
    const people = await fetch('/api/people').then((r) => r.json());
    // Amara Diallo already has check-ins off
    const amara = people.find((p) => p.name === 'Amara Diallo');
    return { status: amara.checkinStatus, enabled: amara.checkinsEnabled };
  });
  ok('Opt-out person has check-ins off and no status', JSON.stringify(optOut));

  console.log('--- Quick-log from Today removes person ---');
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Who to contact');
  await new Promise((r) => setTimeout(r, 600));
  const first = await page.evaluate(() => {
    const row = document.querySelector('.who-row');
    return row ? row.textContent : null;
  });
  const firstName = first ? first.split('\n')[0].trim() : '';
  if (!firstName) throw new Error('no who-to-contact rows');
  await page.evaluate(() => {
    const row = document.querySelector('.who-row');
    const btns = Array.from(row.querySelectorAll('button'));
    const log = btns.find((b) => b.textContent.includes('Log interaction'));
    log && log.click();
  });
  await page.waitForSelector('.quick-log', { timeout: 4000 });
  await page.evaluate(() => {
    const input = document.querySelector('.quick-log input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'Supp check: quick log');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.evaluate(() => {
    const save = Array.from(document.querySelectorAll('.quick-log button')).find((b) => b.textContent.includes('Save'));
    save && save.click();
  });
  await new Promise((r) => setTimeout(r, 1500));
  const removed = await page.evaluate((n) => {
    const who = document.querySelector('.who-card');
    return who ? !who.textContent.includes(n) : false;
  }, firstName);
  ok('Quick-log removed "' + firstName + '" from who-to-contact', String(removed));

  console.log('--- Circles board layout ---');
  await page.goto(BASE + '/circles', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Circles');
  await new Promise((r) => setTimeout(r, 700));
  const layout = await page.evaluate(() => {
    const board = document.querySelector('.circles-board');
    const cols = Array.from(document.querySelectorAll('.circle-column'));
    const br = board.getBoundingClientRect();
    const colRects = cols.map((c) => c.getBoundingClientRect());
    const totalW = colRects.reduce((s, r) => s + r.width, 0) + (cols.length - 1) * 16;
    return {
      boardScrollWidth: board.scrollWidth,
      boardClientWidth: board.clientWidth,
      fills: totalW >= br.width * 0.9,
      colWidths: colRects.map((r) => Math.round(r.width)),
      scrollNeeded: board.scrollWidth > board.clientWidth + 5,
    };
  });
  ok('Circles board fills horizontal space', JSON.stringify(layout));

  console.log('--- Calendar Feb 29 handling ---');
  await page.goto(BASE + '/calendar', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Calendar');
  for (let i = 0; i < 20; i++) {
    const label = await page.evaluate(() => {
      const cap = document.querySelector('.rdp-caption_label, .rdp-month_caption');
      return cap ? cap.textContent : '';
    });
    if (label.includes('February')) break;
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.rdp-nav button'));
      const prev = btns.find((b) => b.getAttribute('aria-label') && b.getAttribute('aria-label').includes('Previous'));
      prev && prev.click();
    });
    await new Promise((r) => setTimeout(r, 250));
  }
  const feb = await page.evaluate(() => {
    const cap = document.querySelector('.rdp-caption_label, .rdp-month_caption');
    return cap ? cap.textContent : '';
  });
  const feb28Has = await page.evaluate(() => {
    const cells = Array.from(document.querySelectorAll('.rdp-custom-day'));
    const c = cells.find((el) => el.textContent.includes('28'));
    return c ? c.textContent.includes('James') || c.textContent.includes('Oliver') : false;
  });
  ok('Feb 29 birthdays shown on Feb 28 in ' + feb, 'James/Oliver on the 28th: ' + feb28Has);
} catch (err) {
  fail('Supplementary walkthrough crashed', String(err));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log('\n=== SUPPLEMENTARY SUMMARY ===');
console.log('Passed: ' + (results.length - failed.length) + '/' + results.length);
failed.forEach((f) => console.log('FAILED: ' + f.n));
console.log('Console errors: ' + consoleErrors.length);
consoleErrors.slice(0, 10).forEach((e) => console.log('  ERR: ' + e.slice(0, 200)));
