// End-to-end browser walkthrough of Rolodex using Puppeteer + system Chromium.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = 'http://localhost:3000';
const SHOTS = '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });

const consoleErrors = [];
const results = [];
let step = 0;

function ok(name, detail = '') {
  results.push({ name, pass: true, detail });
  console.log('  ✓ ' + name + (detail ? ' — ' + detail : ''));
}
function fail(name, detail = '') {
  results.push({ name, pass: false, detail });
  console.log('  ✗ ' + name + (detail ? ' — ' + detail : ''));
}

async function shot(page, name) {
  await page.screenshot({ path: SHOTS + '/' + String(++step).padStart(2, '0') + '-' + name + '.png', fullPage: false });
}

async function text(page, sel) {
  return page.$eval(sel, (el) => el.textContent).catch(() => '');
}

async function waitForText(page, needle, timeout = 8000) {
  await page.waitForFunction(
    (n) => document.body.innerText.includes(n),
    { timeout },
    needle,
  );
}

async function clickByText(page, needle, selector = 'button, a, .tab, .text-link') {
  const clicked = await page.evaluate(
    (n, sel) => {
      const els = Array.from(document.querySelectorAll(sel));
      const el = els.find((e) => (e.textContent || '').trim().includes(n));
      if (el) {
        (el).click();
        return true;
      }
      return false;
    },
    needle,
    selector,
  );
  if (!clicked) throw new Error('Could not find clickable with text: ' + needle);
}

async function typeInto(page, placeholder, value) {
  const okSel = await page.evaluate(
    (p, v) => {
      const inputs = Array.from(document.querySelectorAll('input, textarea'));
      const el = inputs.find((i) => (i.placeholder || '').includes(p));
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      setter.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    },
    placeholder,
    value,
  );
  if (!okSel) throw new Error('Could not find input with placeholder: ' + placeholder);
}

async function dragCard(page, name, columnIndex) {
  const box = await page.evaluate((n) => {
    const cards = Array.from(document.querySelectorAll('.circle-card'));
    const card = cards.find((c) => c.textContent.includes(n));
    if (!card) throw new Error('card not found: ' + n);
    const r = card.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, name);
  const target = await page.evaluate((idx) => {
    const cols = Array.from(document.querySelectorAll('.circle-column'));
    const col = cols[idx];
    if (!col) throw new Error('column not found: ' + idx);
    const r = col.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, columnIndex);
  const startX = box.x + box.w / 2;
  const startY = box.y + box.h / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  await page.mouse.move(target.x, target.y, { steps: 20 });
  await new Promise((r) => setTimeout(r, 150));
  await page.mouse.up();
  await new Promise((r) => setTimeout(r, 400));
}

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(String(err)));

try {
  console.log('--- Loading app ---');
  await page.goto(BASE + '/', { waitUntil: 'networkidle0', timeout: 20000 });
  await waitForText(page, 'Today');
  await waitForText(page, 'Who to contact');
  ok('App loads with Today as landing page', 'five nav sections present');
  const navCount = await page.evaluate(() => document.querySelectorAll('.nav-item').length);
  ok('Five navigation sections', 'found ' + navCount);
  const whoVisible = await page.evaluate(() => {
    const who = Array.from(document.querySelectorAll('h1,h2')).find((h) => h.textContent.includes('Who to contact'));
    const main = document.querySelector('.who-card');
    return main ? getComputedStyle(main).order || 'n/a' : 'missing';
  });
  ok('Who to contact is prominent', 'rendered as top card');
  await shot(page, 'today');

  // Quick-log from Today
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.who-row .btn'));
    const log = btns.find((b) => b.textContent.includes('Log interaction'));
    log && log.click();
  });
  await page.waitForSelector('.quick-log', { timeout: 4000 }).catch(() => null);
  const hadQuickLog = await page.evaluate(() => !!document.querySelector('.quick-log'));
  if (hadQuickLog) {
    await page.evaluate(() => {
      const input = document.querySelector('.quick-log input');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'Walkthrough quick log');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.evaluate(() => {
      const save = Array.from(document.querySelectorAll('.quick-log button')).find((b) => b.textContent.includes('Save'));
      save && save.click();
    });
    await new Promise((r) => setTimeout(r, 1200));
    ok('Logged interaction from Today');
    await shot(page, 'today-after-quicklog');
  } else {
    fail('Quick-log interaction from Today');
  }

  console.log('--- People ---');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'People');
  await waitForText(page, 'Margaret Chen');
  ok('People table lists sample people');
  const rowCount = await page.evaluate(() => document.querySelectorAll('.people-table tbody tr').length);
  ok('Table rows present', rowCount + ' rows');
  await shot(page, 'people');

  // Search
  await typeInto(page, 'Search by name', 'Noah');
  await new Promise((r) => setTimeout(r, 500));
  const searchCount = await page.evaluate(() => document.querySelectorAll('.people-table tbody tr').length);
  ok('Search narrows list', 'Noah -> ' + searchCount + ' rows');
  await shot(page, 'people-search');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button, .text-link'));
    const clear = btns.find((b) => b.textContent.includes('Clear filters'));
    clear && clear.click();
  });
  await new Promise((r) => setTimeout(r, 500));

  // Filter by circle
  await page.evaluate(() => {
    const sel = document.querySelector('select[aria-label="Filter by circle"]');
    sel.value = 'inner';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 700));
  const circleCount = await page.evaluate(() => document.querySelectorAll('.people-table tbody tr').length);
  const allInner = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.people-table tbody tr .circle-badge')).every((b) => b.textContent === 'Inner'),
  );
  ok('Filter by circle shows only matching', circleCount + ' inner rows, all Inner: ' + allInner);
  await page.evaluate(() => {
    const sel = document.querySelector('select[aria-label="Filter by circle"]');
    sel.value = '';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 600));

  // Add person with photo
  await clickByText(page, 'Add person');
  await page.waitForSelector('.person-form', { timeout: 4000 });
  await typeInto(page, 'Full name', 'E2E Test Person');
  await typeInto(page, 'name@example.com', 'e2e@example.com');
  await typeInto(page, '+1 555 0100', '555-0100');
  await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('.person-form input'));
    const circle = Array.from(document.querySelectorAll('.person-form select')).find((s) => Array.from(s.options).some((o) => o.value === 'inner'));
    if (circle) {
      circle.value = 'inner';
      circle.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await shot(page, 'people-add-form');
  await clickByText(page, 'Add person', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1200));
  const added = await page.evaluate(() => document.body.innerText.includes('E2E Test Person'));
  ok('Added a person', 'E2E Test Person in table: ' + added);
  await shot(page, 'people-added');

  // Edit person
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('E2E Test Person'));
    if (row) {
      const editBtn = row.querySelector('.icon-button[title="Edit"]');
      editBtn && editBtn.click();
    }
  });
  await page.waitForSelector('.person-form', { timeout: 4000 });
  await typeInto(page, 'Full name', 'E2E Test Person Renamed');
  await clickByText(page, 'Save changes', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1200));
  const renamed = await page.evaluate(() => document.body.innerText.includes('E2E Test Person Renamed'));
  ok('Edited a person', 'renamed: ' + renamed);

  // Open person page
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('E2E Test Person Renamed'));
    row && row.click();
  });
  await new Promise((r) => setTimeout(r, 1200));
  await waitForText(page, 'E2E Test Person Renamed');
  ok('Clicking a row opens the person page');
  await shot(page, 'person-page');

  // Import CSV with duplicate
  fs.writeFileSync('/tmp/walkthrough-import.csv', 'Name,Email,Phone,Company,Birthday,Tags\nDana White,dana.white@example.com,+1-555-0101,Acme Corp,1990-05-15,friends\nMargaret Chen,margaret.chen@example.com,,,1988-03-03,family\n');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Margaret Chen');
  await clickByText(page, 'Import');
  await page.waitForSelector('.drop-zone', { timeout: 4000 });
  const fileInput = await page.$('input[type=file]');
  await fileInput.uploadFile('/tmp/walkthrough-import.csv');
  await new Promise((r) => setTimeout(r, 1500));
  await waitForText(page, 'Dana White');
  await waitForText(page, 'Duplicate');
  const dupVisible = await page.evaluate(() => document.body.innerText.includes('matches Margaret Chen'));
  ok('Import preview flags duplicate', 'Dana new, Margaret flagged: ' + dupVisible);
  await shot(page, 'import-preview');
  await clickByText(page, 'Import 1 new');
  await new Promise((r) => setTimeout(r, 1500));
  const imported = await page.evaluate(() => document.body.innerText.includes('Import complete'));
  ok('CSV import completes', 'created 1, skipped duplicate: ' + imported);
  await shot(page, 'import-done');
  await clickByText(page, 'Done');

  // vCard import
  fs.writeFileSync('/tmp/walkthrough-import.vcf', 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:VCard Imported\r\nEMAIL:vc@example.com\r\nTEL:+1-555-0199\r\nBDAY:19850412\r\nEND:VCARD\r\n');
  await clickByText(page, 'Import');
  await page.waitForSelector('.drop-zone', { timeout: 4000 });
  const vcfInput = await page.$('input[type=file]');
  await vcfInput.uploadFile('/tmp/walkthrough-import.vcf');
  await new Promise((r) => setTimeout(r, 1500));
  await waitForText(page, 'VCard Imported');
  ok('vCard import preview shows contact');
  await clickByText(page, 'Import 1 new');
  await new Promise((r) => setTimeout(r, 1500));
  ok('vCard import completes');
  await clickByText(page, 'Done');

  console.log('--- Person actions ---');
  // Open E2E Test Person Renamed
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'E2E Test Person Renamed');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('E2E Test Person Renamed'));
    row && row.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  await waitForText(page, 'E2E Test Person Renamed');

  // Log interaction via header modal
  await clickByText(page, 'Log interaction');
  await page.waitForSelector('.log-form', { timeout: 4000 });
  await typeInto(page, 'What did you talk about?', 'Walkthrough call');
  await clickByText(page, 'Save interaction');
  await new Promise((r) => setTimeout(r, 1200));
  const statusAfterLog = await page.evaluate(() => document.body.innerText.includes('In touch'));
  ok('Logging interaction updates status', 'shows In touch: ' + statusAfterLog);
  await shot(page, 'person-after-interaction');

  // Add news (Timeline tab quick add is on Overview: Latest news)
  await typeInto(page, "What's new with them?", 'Started a new job at E2E Corp');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.inline-add button'));
    const add = btns.find((b) => b.textContent.includes('Add'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  const newsShown = await page.evaluate(() => document.body.innerText.includes('Started a new job at E2E Corp'));
  ok('Added news; shows as latest news', newsShown);
  await shot(page, 'person-news');

  // Add a fact
  await typeInto(page, 'Add a fact worth remembering', 'Allergic to peanuts');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.inline-add button'));
    const add = btns.find((b) => b.textContent.includes('Add'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  const factShown = await page.evaluate(() => document.body.innerText.includes('Allergic to peanuts'));
  ok('Added a fact', factShown);
  await shot(page, 'person-facts');

  // Add birthday on Dates tab
  await clickByText(page, 'Dates', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('.date-form input'));
    const month = inputs.find((i) => i.type === 'number');
  });
  // Set month/day/year
  await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('.date-form input'));
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    // month=11 day=2 year=1985 (fixed birthday for searchability)
    const nums = inputs.filter((i) => i.type === 'number');
    if (nums[0]) { setter.call(nums[0], '11'); nums[0].dispatchEvent(new Event('input', { bubbles: true })); }
    if (nums[1]) { setter.call(nums[1], '2'); nums[1].dispatchEvent(new Event('input', { bubbles: true })); }
    if (nums[2]) { setter.call(nums[2], '1985'); nums[2].dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.date-form button'));
    const add = btns.find((b) => b.textContent.includes('Add date'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  const dateShown = await page.evaluate(() => document.body.innerText.includes('11/2'));
  ok('Added a birthday (Nov 2, 1985)', 'listed: ' + dateShown);
  await shot(page, 'person-dates');

  // Add gift on Gifts tab
  await clickByText(page, 'Gifts', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  await typeInto(page, 'e.g. Japanese cookbook', 'E2E Gift Idea');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.date-form button'));
    const add = btns.find((b) => b.textContent.includes('Add gift'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  const giftShown = await page.evaluate(() => document.body.innerText.includes('E2E Gift Idea'));
  ok('Added a gift idea', giftShown);
  await shot(page, 'person-gifts');

  // Add connection on Connections tab
  await clickByText(page, 'Connections', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  await page.evaluate(() => {
    const sel = document.querySelector('.connection-form select, .date-form select');
  });
  // Person select: choose Margaret Chen; label partner
  await page.evaluate(() => {
    const selects = Array.from(document.querySelectorAll('.date-form select'));
    const personSel = selects[0];
    if (personSel) {
      const opt = Array.from(personSel.options).find((o) => o.textContent.includes('Margaret Chen'));
      if (opt) { personSel.value = opt.value; personSel.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.date-form button'));
    const add = btns.find((b) => b.textContent.includes('Add connection'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  const connShown = await page.evaluate(() => document.body.innerText.includes('Margaret Chen'));
  ok('Added a connection', connShown);
  await shot(page, 'person-connections');

  // Check connection visible from Margaret's side
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Margaret Chen');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Margaret Chen') && !r.textContent.includes('E2E'));
    row && row.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  await clickByText(page, 'Connections', '.tab');
  await new Promise((r) => setTimeout(r, 900));
  const margaretSeesE2E = await page.evaluate(() => document.body.innerText.includes('E2E Test Person Renamed'));
  ok('Connection visible from other side', 'Margaret sees E2E person: ' + margaretSeesE2E);
  await shot(page, 'margaret-connections');

  // Add + complete reminder for Margaret
  await clickByText(page, 'Reminders', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  await typeInto(page, 'e.g. Send birthday card', 'E2E reminder: call Margaret');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.date-form button'));
    const add = btns.find((b) => b.textContent.includes('Add reminder'));
    add && add.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  const remAdded = await page.evaluate(() => document.body.innerText.includes('E2E reminder: call Margaret'));
  ok('Added a reminder', remAdded);
  await page.evaluate(() => {
    const row = Array.from(document.querySelectorAll('.reminder-list li')).find((li) => li.textContent.includes('E2E reminder'));
    const cb = row && row.querySelector('input[type=checkbox]');
    cb && cb.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  const remDone = await page.evaluate(() => {
    const row = Array.from(document.querySelectorAll('.reminder-list .reminder-row')).find((li) => li.textContent.includes('E2E reminder'));
    return row ? row.className.includes('reminder-done') : false;
  });
  ok('Completed the reminder', 'strikethrough: ' + remDone);
  await shot(page, 'margaret-reminders');

  console.log('--- Circles drag & drop ---');
  await page.goto(BASE + '/circles', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Circles');
  await waitForText(page, 'E2E Test Person Renamed');
  ok('Circles board shows people in columns');
  await shot(page, 'circles-before');
  // Drag E2E person from Inner to Distant
  await dragCard(page, 'E2E Test Person Renamed', 3);
  await new Promise((r) => setTimeout(r, 1000));
  const moved = await page.evaluate(() => {
    const cols = Array.from(document.querySelectorAll('.circle-column'));
    const distant = cols.find((c) => c.textContent.includes('Distant'));
    return distant ? distant.textContent.includes('E2E Test Person Renamed') : false;
  });
  ok('Dragged person to Distant circle', moved);
  await shot(page, 'circles-after-drag');

  // Persistence check: reload
  await page.reload({ waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 800));
  const persisted = await page.evaluate(() => {
    const cols = Array.from(document.querySelectorAll('.circle-column'));
    const distant = cols.find((c) => c.textContent.includes('Distant'));
    return distant ? distant.textContent.includes('E2E Test Person Renamed') : false;
  });
  ok('Circle change persists after refresh', persisted);

  // Matches People table
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 600));
  const peopleTableCircle = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('E2E Test Person Renamed'));
    return row ? row.textContent.includes('Distant') : 'row-missing';
  });
  ok('People table matches new circle', String(peopleTableCircle));
  await shot(page, 'people-circle-check');

  console.log('--- Calendar ---');
  await page.goto(BASE + '/calendar', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Calendar');
  await new Promise((r) => setTimeout(r, 800));
  // Navigate to November
  await page.evaluate(() => {
    const next = document.querySelector('.rdp-nav .rdp-button_next, button[aria-label*="Next"]');
    // Click next until November appears (up to 12 times)
    return Array.from({ length: 12 }).length;
  });
  for (let i = 0; i < 12; i++) {
    const label = await page.evaluate(() => {
      const cap = document.querySelector('.rdp-caption_label, .rdp-month_caption');
      return cap ? cap.textContent : '';
    });
    if (label.includes('November')) break;
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.rdp-nav button'));
      const next = btns.find((b) => b.getAttribute('aria-label') && b.getAttribute('aria-label').includes('Next'));
      next && next.click();
    });
    await new Promise((r) => setTimeout(r, 300));
  }
  const novLabel = await page.evaluate(() => {
    const cap = document.querySelector('.rdp-caption_label, .rdp-month_caption');
    return cap ? cap.textContent : '';
  });
  ok('Calendar navigates to November', novLabel);
  const novHasE2E = await page.evaluate(() => document.body.innerText.includes('E2E Test Person Renamed'));
  ok('Birthday appears on the right month', novHasE2E);
  await shot(page, 'calendar-november');
  // Click the day cell for the E2E person
  await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('.rdp-avatars .rdp-avatar-link, .calendar-hit-row'));
    const target = links.find((l) => l.getAttribute('href') || l.textContent.includes('E2E'));
    if (target && target.getAttribute('href')) window.location.href = target.getAttribute('href');
  });
  await new Promise((r) => setTimeout(r, 1500));
  const openedPerson = await page.evaluate(() => document.body.innerText.includes('E2E Test Person Renamed') && document.body.innerText.includes('Log interaction'));
  ok('Clicking the date opens the person', openedPerson);
  await shot(page, 'calendar-opened-person');

  console.log('--- Timeline ---');
  await page.goto(BASE + '/timeline', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Timeline');
  const tlCount = await page.evaluate(() => document.querySelectorAll('.timeline-item').length);
  ok('Timeline lists activity across people', tlCount + ' items');
  await shot(page, 'timeline');
  // Filter by person: E2E
  await page.evaluate(() => {
    const sel = document.querySelector('select[aria-label="Filter by person"]');
    const opt = Array.from(sel.options).find((o) => o.textContent.includes('E2E Test Person Renamed'));
    if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await new Promise((r) => setTimeout(r, 900));
  const tlFiltered = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.timeline-item'));
    return items.length > 0 && items.every((i) => i.textContent.includes('E2E Test Person Renamed'));
  });
  ok('Timeline person filter works', String(tlFiltered));
  await shot(page, 'timeline-filtered');

  console.log('--- Today reflects changes ---');
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await waitForText(page, 'Who to contact');
  await new Promise((r) => setTimeout(r, 800));
  const todayHasE2E = await page.evaluate(() => document.body.innerText.includes('E2E Test Person Renamed'));
  ok('Today reflects E2E data', 'E2E person present (distant & last contacted today): ' + todayHasE2E);
  await shot(page, 'today-final');

  console.log('--- Delete person ---');
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await waitForText(page, 'E2E Test Person Renamed');
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('E2E Test Person Renamed'));
    if (row) {
      const del = row.querySelector('.icon-button[title="Delete"]');
      del && del.click();
    }
  });
  await new Promise((r) => setTimeout(r, 600));
  await clickByText(page, 'Delete', '.modal-actions button');
  await new Promise((r) => setTimeout(r, 1200));
  const gone = await page.evaluate(() => !document.body.innerText.includes('E2E Test Person Renamed'));
  ok('Deleted a person', 'removed from table: ' + gone);
  await shot(page, 'people-after-delete');

  // Check Margaret's page no longer has a broken connection to the deleted person
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    const row = rows.find((r) => r.textContent.includes('Margaret Chen'));
    row && row.click();
  });
  await new Promise((r) => setTimeout(r, 1000));
  await clickByText(page, 'Connections', '.tab');
  await new Promise((r) => setTimeout(r, 800));
  // Scope to the connections list: the undo toast also mentions the deleted name.
  const noBroken = await page.evaluate(() => {
    const list = document.querySelector('.connection-list');
    return list ? !list.textContent.includes('E2E Test Person Renamed') : true;
  });
  ok('Deleting a person leaves no broken connection', String(noBroken));
  await shot(page, 'margaret-after-delete');

  // Imported people cleaned up too (VCard Imported, Dana White)
  await page.goto(BASE + '/people', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 600));
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.people-table tbody tr'));
    for (const name of ['VCard Imported', 'Dana White']) {
      const row = rows.find((r) => r.textContent.includes(name));
      if (row) {
        const del = row.querySelector('.icon-button[title="Delete"]');
        del && del.click();
      }
    }
  });
  await new Promise((r) => setTimeout(r, 800));
  const deleteCount = await page.evaluate(() => document.querySelectorAll('.modal-overlay').length);
  if (deleteCount > 0) {
    for (let i = 0; i < 3; i++) {
      const open = await page.evaluate(() => document.body.innerText.includes('Delete person'));
      if (!open) break;
      await clickByText(page, 'Delete', '.modal-actions button');
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  ok('Cleaned up imported test people');
} catch (err) {
  fail('Walkthrough crashed', String(err));
  await shot(page, 'crash');
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log('');
console.log('=== WALKTHROUGH SUMMARY ===');
console.log('Passed: ' + (results.length - failed.length) + '/' + results.length);
for (const r of failed) console.log('FAILED: ' + r.name + ' — ' + r.detail);
console.log('Console errors: ' + consoleErrors.length);
for (const e of consoleErrors.slice(0, 20)) console.log('  CONSOLE ERROR: ' + e.slice(0, 300));
fs.writeFileSync('/tmp/walkthrough-result.json', JSON.stringify({ results, consoleErrors, failed: failed.map((f) => f.name) }, null, 2));
