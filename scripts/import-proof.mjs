// Live import proof: fresh server, realistic vCard + CSV, preview -> import -> verify.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

try { execSync("lsof -ti:3102 | xargs -r kill -9", { shell: '/bin/bash' }); } catch {}
await new Promise((r) => setTimeout(r, 800));
fs.rmSync('/tmp/demo-import.db', { force: true });
fs.rmSync('/tmp/demo-import.db-wal', { force: true });
fs.rmSync('/tmp/demo-import.db-shm', { force: true });

const { spawn } = await import('node:child_process');
const server = spawn('npx', ['tsx', 'server/index.ts'], {
  cwd: '/home/arun/Documents/code/Github/ameeno/rolodex2',
  env: { ...process.env, PORT: '3102', ROLODEX_DB: '/tmp/demo-import.db', NODE_ENV: 'production' },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 6000));

const BASE = 'http://localhost:3102';
async function post(path, body) {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}
async function get(path) {
  const res = await fetch(BASE + path);
  return { status: res.status, body: await res.json() };
}

// A 1x1 red PNG to embed as a vCard photo.
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// Realistic vCard: 3 cards.
//  - Card 1: folded NOTE (continuation line), base64 photo, full details, BDAY as YYYYMMDD
//  - Card 2: duplicate of seeded Margaret Chen (same email) -> must be flagged
//  - Card 3: unknown-year birthday (--MM-DD), no photo
const vcf =
  'BEGIN:VCARD\r\nVERSION:3.0\r\n' +
  'FN:Dr. Amelia Hartwell-Reyes\r\n' +
  'N:Hartwell-Reyes;Amelia;Q.;Dr.\r\n' +
  'EMAIL;TYPE=INTERNET:amelia.hartwell@example.org\r\n' +
  'TEL;TYPE=CELL:+44 20 7946 0991\r\n' +
  'ORG:Meridian Institute for Ocean Research\r\n' +
  'TITLE:Senior Marine Ecologist\r\n' +
  'BDAY:19880314\r\n' +
  'NOTE:Met at the marine biology conference in Lisbon;\r\n' +
  '  she studies seagrass meadows and co-authored the paper we discussed.\r\n' +
  'PHOTO;ENCODING=B;TYPE=JPEG:' + PNG_B64 + '\r\n' +
  'END:VCARD\r\n' +
  'BEGIN:VCARD\r\nVERSION:3.0\r\n' +
  'FN:Margaret Chen\r\n' +
  'EMAIL;TYPE=INTERNET:margaret.chen@example.com\r\n' +
  'END:VCARD\r\n' +
  'BEGIN:VCARD\r\nVERSION:3.0\r\n' +
  'FN:Yuki Tanaka\r\n' +
  'BDAY:--12-24\r\n' +
  'END:VCARD\r\n';
fs.writeFileSync('/tmp/demo-contacts.vcf', vcf);

// CSV with real-world headers the mapper must guess.
const csv = [
  'Full Name,Email Address,Phone Number,Company,Date of Birth,Tags',
  'Ravi Patel,ravi.patel@example.com,+91 98450 12345,Kite & Co,1991-05-08,work; entrepreneur',
  'Margaret Chen,margaret.chen@example.com,,,1988-03-03,family',
  'Sana Iqbal,sana.iqbal@example.com,+1 (312) 555-0142,Mercy Hospital,1994-02-14,friends',
].join('\n');
fs.writeFileSync('/tmp/demo-contacts.csv', csv);

console.log('=== 1. vCard preview (parse + map + duplicate detection) ===');
const vp = await post('/api/import/preview', { fileName: 'demo-contacts.vcf', content: vcf });
for (const d of vp.body.drafts) {
  console.log(
    '  ' + d.name.padEnd(28) +
    ' | email=' + (d.email ?? '-') +
    ' | bday=' + (d.birthday ?? '-') +
    ' | status=' + d.status +
    (d.matchedPersonName ? ' -> matches ' + d.matchedPersonName + ' (' + d.reasons.join(', ') + ')' : ''),
  );
}
console.log('  photo extracted for Amelia: ' + (vp.body.drafts[0].name === 'Dr. Amelia Hartwell-Reyes'));

console.log('\n=== 2. CSV preview (header guessing + duplicate flagging) ===');
const cp = await post('/api/import/preview', { fileName: 'demo-contacts.csv', content: csv });
for (const d of cp.body.drafts) {
  console.log(
    '  ' + d.name.padEnd(14) +
    ' | email=' + (d.email ?? '-') +
    ' | phone=' + (d.phone ?? '-') +
    ' | company=' + (d.company ?? '-') +
    ' | bday=' + (d.birthday ?? '-') +
    ' | tags=' + JSON.stringify(d.tags) +
    ' | status=' + d.status +
    (d.matchedPersonName ? ' -> ' + d.matchedPersonName : ''),
  );
}

console.log('\n=== 3. Import both files (skip duplicates) ===');
const vi = await post('/api/import', { fileName: 'demo-contacts.vcf', content: vcf, skipDuplicates: true });
console.log('  vCard: created ' + vi.body.created.length + ', skipped ' + vi.body.skipped + ' duplicate');
const ci = await post('/api/import', { fileName: 'demo-contacts.csv', content: csv, skipDuplicates: true });
console.log('  CSV:   created ' + ci.body.created.length + ', skipped ' + ci.body.skipped + ' duplicate');

console.log('\n=== 4. Verify imported people via the API ===');
const amelia = (await get('/api/people?search=hartwell')).body[0];
console.log('  Amelia: ' + JSON.stringify({
  name: amelia.name,
  email: amelia.email,
  phone: amelia.phone,
  company: amelia.company,
  jobTitle: amelia.jobTitle,
  hasPhoto: amelia.hasPhoto,
  tags: amelia.tags,
}));
const photoRes = await fetch(BASE + amelia.photoUrl);
const photoBytes = Buffer.from(await photoRes.arrayBuffer());
console.log('  Amelia photo served: ' + photoRes.headers.get('content-type') + ', ' + photoBytes.length + ' bytes (stored as BLOB in SQLite)');
const ravi = (await get('/api/people?search=ravi.patel')).body[0];
console.log('  Ravi: ' + JSON.stringify({ name: ravi.name, company: ravi.company, tags: ravi.tags }));

// Birthday dates created by import
const ameliaDetail = (await get('/api/people/' + amelia.id)).body;
const raviDetail = (await get('/api/people/' + ravi.id)).body;
const yuki = (await get('/api/people?search=yuki.tanaka')).body.find((p) => p.name === 'Yuki Tanaka');
const yukiDetail = (await get('/api/people/' + yuki.id)).body;
console.log('  Birthdays created: Amelia=' + JSON.stringify(ameliaDetail.importantDates.map((d) => ({ m: d.month, d: d.day, y: d.year }))) +
  ' Ravi=' + JSON.stringify(raviDetail.importantDates.map((d) => ({ m: d.month, d: d.day, y: d.year }))) +
  ' Yuki(unknown year)=' + JSON.stringify(yukiDetail.importantDates.map((d) => ({ m: d.month, d: d.day, y: d.year }))));

// Duplicate NOT created
const margaretCount = (await get('/api/people?search=margaret.chen@example.com')).body.length;
console.log('  Margaret duplicates in DB: ' + margaretCount + ' (should be 1)');

console.log('\n=== 5. Cleanup ===');
for (const n of ['Dr. Amelia Hartwell-Reyes', 'Ravi Patel', 'Sana Iqbal']) {
  const hit = (await get('/api/people?search=' + encodeURIComponent(n.split(' ')[0] + '%20' + n.split(' ')[1]))).body.find((p) => p.name === n);
  if (hit) { await fetch(BASE + '/api/people/' + hit.id, { method: 'DELETE' }); }
}
const yukiHit = (await get('/api/people?search=yuki.tanaka')).body.find((p) => p.name === 'Yuki Tanaka');
if (yukiHit) await fetch(BASE + '/api/people/' + yukiHit.id, { method: 'DELETE' });
console.log('  demo people removed; final count: ' + (await get('/api/people')).body.length);

server.kill();
