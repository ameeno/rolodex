// Import parsing tests: CSV, vCard, column mapping and duplicate detection.

import { describe, it, expect } from 'vitest';
import { buildImportPreview, autoGuessMapping, fieldsFromRow } from '../shared/import';
import { parseBday, parseVCardText } from '../shared/vcard';
import type { ExistingPerson } from '../shared/import';

const existing: ExistingPerson[] = [
  { id: '1', name: 'Margaret Chen', email: 'margaret.chen@example.com', phone: '+1 (415) 555-0112' },
  { id: '2', name: 'Tom Novak', email: 'tom.novak@example.com', phone: null },
];

const CSV = [
  'Full Name,Email Address,Phone Number,Company,Date of Birth,Tags',
  'Dana White,dana.white@example.com,+1-555-0101,Acme Corp,1990-05-15,friends',
  'Margaret Chen,margaret.chen@example.com,,,1988-03-03,family',
  'Bob Stone,bob.stone@example.com,+1-555-0102,,1988-11-02,work',
].join('\n');

describe('CSV parsing', () => {
  it('parses rows and guesses the column mapping from headers', () => {
    const preview = buildImportPreview('contacts.csv', CSV, existing);
    expect(preview.format).toBe('csv');
    expect(preview.rawRows).toBe(3);
    expect(preview.newCount).toBe(2);
    expect(preview.duplicateCount).toBe(1);
    const dana = preview.drafts.find((d) => d.name === 'Dana White')!;
    expect(dana.email).toBe('dana.white@example.com');
    expect(dana.company).toBe('Acme Corp');
    expect(dana.birthday).toBe('1990-05-15');
    expect(dana.tags).toEqual(['friends']);
    expect(dana.status).toBe('new');
  });

  it('flags likely duplicates with reasons and a match', () => {
    const preview = buildImportPreview('contacts.csv', CSV, existing);
    const margaret = preview.drafts.find((d) => d.name === 'Margaret Chen')!;
    expect(margaret.status).toBe('duplicate');
    expect(margaret.matchedPersonId).toBe('1');
    expect(margaret.matchedPersonName).toBe('Margaret Chen');
    expect(margaret.reasons).toContain('same email');
    expect(margaret.reasons).toContain('same name');
  });

  it('honours an explicit mapping', () => {
    const weird = ['Person', 'Mail', 'Tel', 'Org', 'Birthday'].join(',') + '\n' + 'Jane Doe,jane@x.com,555,Startup,12-01';
    const preview = buildImportPreview(
      'x.csv',
      weird,
      [],
      { name: 0, email: 1, phone: 2, company: 3, birthday: 4 },
    );
    expect(preview.drafts[0].name).toBe('Jane Doe');
    expect(preview.drafts[0].email).toBe('jane@x.com');
    expect(preview.drafts[0].company).toBe('Startup');
    expect(preview.drafts[0].birthday).toBe('12-01');
  });

  it('autoGuessMapping maps common headers', () => {
    const mapping = autoGuessMapping(['Full Name', 'E-mail', 'Phone', 'Organisation', 'DOB']);
    expect(mapping).toEqual({ name: 0, email: 1, phone: 2, company: 3, birthday: 4 });
  });

  it('fieldsFromRow respects missing columns', () => {
    const f = fieldsFromRow(['Only name', 'ignored'], ['Name', 'X'], { name: 0 });
    expect(f.name).toBe('Only name');
    expect(f.email).toBeNull();
    expect(f.tags).toEqual([]);
  });
});

describe('vCard parsing', () => {
  it('parses a standard vCard with folded lines and quoted-printable', () => {
    const vcf =
      'BEGIN:VCARD\r\n' +
      'VERSION:3.0\r\n' +
      'FN:Ada Lovelace\r\n' +
      'N:Lovelace;Ada;;;\r\n' +
      'EMAIL;TYPE=INTERNET:ada@example.com\r\n' +
      'TEL;TYPE=CELL:+1-555-0100\r\n' +
      'ORG:Analytical Engines\r\n' +
      'TITLE:Mathematician\r\n' +
      'BDAY:18151210\r\n' +
      'NOTE:First programmer\r\n' +
      'END:VCARD\r\n';
    const cards = parseVCardText(vcf);
    expect(cards.length).toBe(1);
    const c = cards[0];
    expect(c.name).toBe('Ada Lovelace');
    expect(c.email).toBe('ada@example.com');
    expect(c.phone).toBe('+1-555-0100');
    expect(c.company).toBe('Analytical Engines');
    expect(c.jobTitle).toBe('Mathematician');
    expect(c.bday).toBe('1815-12-10');
    expect(c.notes).toBe('First programmer');
  });

  it('parses multiple vCards and folded lines', () => {
    const vcf =
      'BEGIN:VCARD\n' +
      'FN:Person \n' +
      ' One\n' +
      'EMAIL:one@example.com\n' +
      'END:VCARD\n' +
      'BEGIN:VCARD\n' +
      'FN:Person Two\n' +
      'ORG:Org;Second\n' +
      'BDAY:--02-14\n' +
      'END:VCARD\n';
    const cards = parseVCardText(vcf);
    expect(cards.length).toBe(2);
    expect(cards[0].name).toBe('Person One');
    expect(cards[1].name).toBe('Person Two');
    expect(cards[1].company).toBe('Org, Second');
    expect(cards[1].bday).toBe('02-14');
  });

  it('extracts a base64 photo from a vCard into the draft', () => {
    const vcf =
      'BEGIN:VCARD\r\nVERSION:3.0\r\n' +
      'FN:Photo Person\r\n' +
      'EMAIL:photo@example.com\r\n' +
      'PHOTO;ENCODING=B;TYPE=JPEG:iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==\r\n' +
      'END:VCARD\r\n';
    const cards = parseVCardText(vcf);
    expect(cards[0].photoDataUrl).toMatch(/^data:image\/jpeg;base64,/);
    const preview = buildImportPreview('photo.vcf', vcf, []);
    expect(preview.drafts[0].photoDataUrl).toMatch(/^data:image\/jpeg;base64,/);
    // CSV drafts never carry a photo
    const csvPreview = buildImportPreview('p.csv', 'Name,Email\nX,x@y.z\n', []);
    expect(csvPreview.drafts[0].photoDataUrl).toBeNull();
  });

  it('builds an import preview from a vCard file and flags duplicates', () => {
    const vcf =
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Tom Novak\r\nEMAIL:tom.novak@example.com\r\nEND:VCARD\r\n' +
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:New Person\r\nEMAIL:new@example.com\r\nEND:VCARD\r\n';
    const preview = buildImportPreview('contacts.vcf', vcf, existing);
    expect(preview.format).toBe('vcard');
    expect(preview.rawRows).toBe(2);
    expect(preview.newCount).toBe(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.drafts[0].matchedPersonName).toBe('Tom Novak');
  });
});

describe('parseBday', () => {
  it('handles common formats', () => {
    expect(parseBday('19900515')).toBe('1990-05-15');
    expect(parseBday('1990-05-15')).toBe('1990-05-15');
    expect(parseBday('--05-15')).toBe('05-15');
    expect(parseBday('05-15')).toBe('05-15');
    expect(parseBday('')).toBeNull();
    expect(parseBday('garbage')).toBeNull();
  });
});
