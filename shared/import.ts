// Import logic: CSV parsing, vCard parsing, column mapping and duplicate detection.
// Pure functions shared by the server, the client and the unit tests.

import Papa from 'papaparse';
import type { ColumnInfo, ImportDraft, ImportPreview } from './types';
import { normalizeForMatch } from './logic';
import { parseBday, parseVCardText, type ParsedVCard } from './vcard';

/** Fields an import can populate. */
export type ImportField =
  | 'name'
  | 'email'
  | 'phone'
  | 'company'
  | 'jobTitle'
  | 'city'
  | 'birthday'
  | 'notes'
  | 'tags';

export const IMPORT_FIELDS: { key: ImportField; label: string }[] = [
  { key: 'name', label: 'Full name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'company', label: 'Company' },
  { key: 'jobTitle', label: 'Job title' },
  { key: 'city', label: 'City' },
  { key: 'birthday', label: 'Birthday' },
  { key: 'notes', label: 'Notes' },
  { key: 'tags', label: 'Tags' },
];

export type Mapping = Partial<Record<ImportField, number>>;

export interface ExistingPerson {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export interface DraftFields {
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  city: string | null;
  birthday: string | null;
  notes: string | null;
  tags: string[];
  photoDataUrl?: string | null;
}

/** Parse CSV text into columns + raw rows. */
export function parseCsvText(text: string): { columns: string[]; rows: string[][] } {
  const result = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' });
  const all = result.data.filter((r) => r.some((c) => String(c).trim().length > 0));
  const columns = all.length > 0 ? all[0].map((c) => String(c).trim()) : [];
  const rows = all.slice(1).map((r) => r.map((c) => String(c).trim()));
  return { columns, rows };
}

const HEADER_HINTS: Record<string, ImportField> = {
  name: 'name',
  fullname: 'name',
  'full name': 'name',
  'fullname ': 'name',
  'contact name': 'name',
  firstname: 'name',
  first: 'name',
  lastname: 'name',
  last: 'name',
  contact: 'name',
  email: 'email',
  'e-mail': 'email',
  'email address': 'email',
  'emailaddress': 'email',
  mail: 'email',
  phone: 'phone',
  'phone number': 'phone',
  'phonenumber': 'phone',
  telephone: 'phone',
  tel: 'phone',
  mobile: 'phone',
  cell: 'phone',
  company: 'company',
  organisation: 'company',
  organization: 'company',
  org: 'company',
  employer: 'company',
  jobtitle: 'jobTitle',
  title: 'jobTitle',
  position: 'jobTitle',
  role: 'jobTitle',
  city: 'city',
  town: 'city',
  location: 'city',
  birthday: 'birthday',
  dob: 'birthday',
  birthdate: 'birthday',
  'date of birth': 'birthday',
  bday: 'birthday',
  notes: 'notes',
  note: 'notes',
  comments: 'notes',
  tags: 'tags',
  tag: 'tags',
  groups: 'tags',
  categories: 'tags',
};

/** Guess a column mapping from header names. */
export function autoGuessMapping(columns: string[]): Mapping {
  const mapping: Mapping = {};
  columns.forEach((header, index) => {
    const key = header.trim().toLowerCase();
    const field = HEADER_HINTS[key];
    if (field && mapping[field] === undefined) mapping[field] = index;
  });
  return mapping;
}

function cleanBirthday(raw: string): string | null {
  if (!raw) return null;
  return parseBday(raw);
}

function splitTags(raw: string): string[] {
  return (raw ?? '')
    .split(/[,;]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/** Build draft fields from a raw row using a mapping. */
export function fieldsFromRow(
  row: string[],
  columns: string[],
  mapping: Mapping,
): DraftFields {
  const get = (field: ImportField): string => {
    const idx = mapping[field];
    if (idx === undefined || idx < 0 || idx >= row.length) return '';
    return row[idx] ?? '';
  };
  return {
    name: get('name').trim(),
    email: get('email').trim() || null,
    phone: get('phone').trim() || null,
    company: get('company').trim() || null,
    jobTitle: get('jobTitle').trim() || null,
    city: get('city').trim() || null,
    birthday: cleanBirthday(get('birthday')),
    notes: get('notes').trim() || null,
    tags: splitTags(get('tags')),
    photoDataUrl: null,
  };
}

/** Detect whether a draft matches an existing person. */
export function detectDuplicate(
  fields: DraftFields,
  existing: ExistingPerson[],
): { status: 'new' | 'duplicate'; matchedPersonId: string | null; matchedPersonName: string | null; reasons: string[] } {
  const email = normalizeForMatch(fields.email);
  const phone = normalizeForMatch(fields.phone);
  const name = normalizeForMatch(fields.name);
  const reasons: string[] = [];

  if (!email && !phone && !name) {
    return { status: 'new', matchedPersonId: null, matchedPersonName: null, reasons: [] };
  }

  let best: ExistingPerson | null = null;
  for (const p of existing) {
    let score = 0;
    if (email && normalizeForMatch(p.email) === email) {
      score += 3;
      if (!reasons.includes('same email')) reasons.push('same email');
    }
    if (phone && normalizeForMatch(p.phone) === phone) {
      score += 3;
      if (!reasons.includes('same phone')) reasons.push('same phone');
    }
    if (name && normalizeForMatch(p.name) === name) {
      score += 1;
      if (!reasons.includes('same name')) reasons.push('same name');
    }
    if (score > 0 && (!best || score > (best as any)._score)) {
      best = { ...p, _score: score } as any;
    }
  }
  if (best) {
    return {
      status: 'duplicate',
      matchedPersonId: best.id,
      matchedPersonName: best.name,
      reasons,
    };
  }
  return { status: 'new', matchedPersonId: null, matchedPersonName: null, reasons: [] };
}

function vcardToFields(v: ParsedVCard): DraftFields {
  return {
    name: v.name,
    email: v.email,
    phone: v.phone,
    company: v.company,
    jobTitle: v.jobTitle,
    city: v.city,
    birthday: v.bday ? v.bday : null,
    notes: v.notes,
    tags: [],
    photoDataUrl: v.photoDataUrl,
  };
}

function formatForPreview(header: string, sample: string): string {
  return sample.length > 24 ? sample.slice(0, 24) + '…' : sample;
}

/** Build a full preview for an uploaded file. */
export function buildImportPreview(
  fileName: string,
  content: string,
  existing: ExistingPerson[],
  mapping?: Mapping,
): ImportPreview {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.vcf') || lower.endsWith('.vcard')) {
    const cards = parseVCardText(content);
    const fields = cards.map(vcardToFields);
    const drafts: ImportDraft[] = fields.map((f, i) => {
      const dup = detectDuplicate(f, existing);
      return {
        rowIndex: i,
        name: f.name,
        email: f.email,
        phone: f.phone,
        company: f.company,
        jobTitle: f.jobTitle,
        city: f.city,
        birthday: f.birthday,
        notes: f.notes,
        tags: f.tags,
        photoDataUrl: f.photoDataUrl ?? null,
        status: dup.status,
        matchedPersonId: dup.matchedPersonId,
        matchedPersonName: dup.matchedPersonName,
        reasons: dup.reasons,
      };
    });
    return {
      fileName,
      format: 'vcard',
      columns: [],
      drafts,
      rawRows: cards.length,
      duplicateCount: drafts.filter((d) => d.status === 'duplicate').length,
      newCount: drafts.filter((d) => d.status === 'new').length,
    };
  }

  // CSV
  const { columns, rows } = parseCsvText(content);
  const finalMapping = mapping && Object.keys(mapping).length > 0 ? mapping : autoGuessMapping(columns);
  const drafts: ImportDraft[] = rows.map((row, i) => {
    const f = fieldsFromRow(row, columns, finalMapping);
    const dup = detectDuplicate(f, existing);
    return {
      rowIndex: i,
      name: f.name,
      email: f.email,
      phone: f.phone,
      company: f.company,
      jobTitle: f.jobTitle,
      city: f.city,
      birthday: f.birthday,
      notes: f.notes,
      tags: f.tags,
      photoDataUrl: f.photoDataUrl ?? null,
      status: dup.status,
      matchedPersonId: dup.matchedPersonId,
      matchedPersonName: dup.matchedPersonName,
      reasons: dup.reasons,
    };
  });
  return {
    fileName,
    format: 'csv',
    columns: columns.map((c, i) => ({
      index: i,
      header: c || `Column ${i + 1}`,
      sample: formatForPreview(c, rows[0]?.[i] ?? ''),
    })),
    drafts,
    rawRows: rows.length,
    duplicateCount: drafts.filter((d) => d.status === 'duplicate').length,
    newCount: drafts.filter((d) => d.status === 'new').length,
  };
}
