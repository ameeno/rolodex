// Visual compliance scan: checks the running app for banned elements
// (background gradients, purple backgrounds, gradient buttons, single-side
// accent border lines) and confirms avatars render.
import puppeteer from 'puppeteer-core';

const BASE = 'http://localhost:3000';
const PAGES = ['/', '/people', '/circles', '/calendar', '/timeline'];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));

const findings = [];

for (const path of PAGES) {
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 700));
  const scan = await page.evaluate(() => {
    const issues = [];
    const all = Array.from(document.querySelectorAll('body *'));
    for (const el of all) {
      const cs = getComputedStyle(el);
      const tag = el.tagName.toLowerCase();
      const cls = String(el.className || '').slice(0, 50);
      const label = tag + (cls ? '.' + cls : '');

      // 1. Background gradients anywhere
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && cs.backgroundImage.includes('gradient')) {
        issues.push({ type: 'gradient', label, value: cs.backgroundImage.slice(0, 90) });
      }
      // 2. Purple-ish backgrounds on sizable elements
      const m = cs.backgroundColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        const r = +m[1], g = +m[2], b = +m[3];
        if (b > 110 && b - r > 45 && b - g > 35) {
          const rect = el.getBoundingClientRect();
          if (rect.width * rect.height > 400) {
            issues.push({ type: 'purple-background', label, value: cs.backgroundColor });
          }
        }
      }
      // 3. Single-side accent border: exactly one side colored, others neutral/transparent
      if (parseFloat(cs.borderTopWidth) + parseFloat(cs.borderRightWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(cs.borderLeftWidth) > 0) {
        const colors = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
        const widths = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth];
        const colored = colors.filter((c, i) => parseFloat(widths[i]) > 0 && !/0, 0, 0/.test(c) && c !== 'rgb(226, 229, 233)' && c !== 'rgb(237, 240, 242)');
        if (colored.length === 1 && parseFloat(widths[colors.indexOf(colored[0])]) > 1.5) {
          issues.push({ type: 'single-side-accent-border', label, value: colored[0] });
        }
      }
    }
    const styles = all.map((el) => getComputedStyle(el));
    const uses = {
      amber: styles.some((cs) => cs.color === 'rgb(236, 173, 10)' || cs.backgroundColor === 'rgb(236, 173, 10)'),
      blue: styles.some((cs) => cs.color === 'rgb(32, 157, 215)' || cs.backgroundColor === 'rgb(32, 157, 215)'),
      purple: styles.some((cs) => cs.color === 'rgb(117, 57, 145)'),
    };
    const imgs = Array.from(document.querySelectorAll('img.avatar'));
    const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0).length;
    const fallbacks = document.querySelectorAll('.avatar-fallback').length;
    return { issues, uses, broken, total: imgs.length, fallbacks };
  });
  findings.push({ path, ...scan });
}

await browser.close();

let problems = 0;
for (const f of findings) {
  console.log('\n=== ' + f.path + ' ===');
  if (f.issues.length) {
    const seen = new Set();
    for (const i of f.issues) {
      const k = i.type + i.label;
      if (seen.has(k)) continue;
      seen.add(k);
      console.log('  ISSUE ' + i.type + ': ' + i.label + ' ' + (i.value || ''));
      problems++;
    }
  } else {
    console.log('  no banned elements found');
  }
  console.log('  brand: amber=' + f.uses.amber + ' blue=' + f.uses.blue + ' purple-accent=' + f.uses.purple);
  console.log('  avatars: ' + f.total + ' imgs (' + f.broken + ' broken), ' + f.fallbacks + ' initials fallbacks');
}
console.log('\nTotal visual issues: ' + problems);
console.log('Console errors: ' + consoleErrors.length);
consoleErrors.slice(0, 10).forEach((e) => console.log('  ERR: ' + e.slice(0, 200)));
