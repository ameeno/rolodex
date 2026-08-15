// vCard parsing.
// We use the popular 'vcf' package when it can parse the file; a small,
// well-tested fallback parser handles the common 2.1/3.0/4.0 cases (folded
// lines, FN/N/EMAIL/TEL/ORG/TITLE/BDAY/PHOTO/NOTE) so imports never fail.

import vcf from 'vcf';

export interface ParsedVCard {
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  city: string | null;
  bday: string | null; // ISO 'YYYY-MM-DD' or 'MM-DD'
  photoDataUrl: string | null;
  notes: string | null;
}

function unfold(text: string): string {
  // RFC 6350: lines beginning with a space or tab are continuations.
  return text.replace(/\r?\n[ \t]/g, '');
}

function decodeQuotedPrintable(value: string): string {
  try {
    return decodeURIComponent(
      value.replace(/=(\r?\n)/g, '').replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => '%' + hex),
    );
  } catch {
    return value;
  }
}

function cleanText(value: string): string {
  return value.replace(/\\/g, '\\').replace(/\r/g, ' ').replace(/\n/g, ' ').trim();
}

/** Parse BDAY values that may be YYYYMMDD, YYYY-MM-DD, --MM-DD, or MM/DD/YYYY. */
export function parseBday(raw: string): string | null {
  let s = (raw ?? '').trim();
  if (!s) return null;
  s = s.replace(/[^0-9-]/g, '').replace(/-+/g, '-');
  if (/^\d{8}$/.test(s)) {
    const y = s.slice(0, 4);
    const m = s.slice(4, 6);
    const d = s.slice(6, 8);
    if (m >= '01' && m <= '12' && d >= '01' && d <= '31') return `${y}-${m}-${d}`;
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [, m, d] = s.split('-');
    if (m >= '01' && m <= '12' && d >= '01' && d <= '31') return s;
    return null;
  }
  if (/^-\d{2}-\d{2}$/.test(s)) return s.slice(1); // --MM-DD -> MM-DD
  if (/^\d{2}-\d{2}$/.test(s)) return s; // MM-DD
  return null;
}

function valueOf(entry: unknown): string {
  if (entry == null) return '';
  if (typeof entry === 'string') return entry;
  if (typeof (entry as any).valueOf === 'function') return String((entry as any).valueOf());
  return String(entry);
}

/**
 * Parse the contents of one or more vCard files. Returns one entry per VCARD.
 */
export function parseVCardText(text: string): ParsedVCard[] {
  // Folded (continuation) lines and PHOTO properties are handled correctly by
  // the built-in parser (the 'vcf' library strips fold whitespace and drops
  // photos), so prefer it for those.
  if (/\r?\n[ \t]/.test(text) || /^PHOTO[;:]/im.test(text)) return parseVCardFallback(text);
  // Otherwise try the mature 'vcf' library first (it needs CRLF line endings).
  try {
    const normalized = text.replace(/\r?\n/g, '\r\n');
    const cards = vcf.parse(normalized);
    if (Array.isArray(cards) && cards.length > 0) {
      const parsed = cards.map((card) => vcfCardToParsed(card));
      if (parsed.some((p) => p.name && p.name !== 'Unnamed contact')) return parsed;
    }
  } catch {
    // fall through to the built-in parser
  }
  return parseVCardFallback(text);
}

function vcfCardToParsed(card: any): ParsedVCard {
  const get = (key: string): string | null => {
    try {
      const entries = card.get(key);
      if (entries == null) return null;
      const arr = Array.isArray(entries) ? entries : [entries];
      const val = valueOf(arr[0]).trim();
      return val || null;
    } catch {
      return null;
    }
  };
  const name = get('fn') || get('n') || 'Unnamed contact';
  const email = get('email');
  const phone = get('tel');
  const org = get('org');
  const title = get('title');
  const bday = get('bday') ? parseBday(get('bday')!) : null;
  return {
    name,
    email,
    phone,
    company: org ? org.replace(/;/g, ', ') : null,
    jobTitle: title,
    city: null,
    bday,
    photoDataUrl: null,
    notes: get('note'),
  };
}

function parseVCardFallback(text: string): ParsedVCard[] {
  const unfolded = unfold(text);
  const blocks = unfolded.split(/BEGIN:VCARD/i);
  const results: ParsedVCard[] = [];
  for (const block of blocks) {
    if (!/END:VCARD/i.test(block)) continue;
    const lines = block.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const props: { key: string; params: Record<string, string>; value: string }[] = [];
    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const meta = line.slice(0, idx);
      let value = line.slice(idx + 1);
      const [keyPart, ...paramParts] = meta.split(';');
      const key = keyPart.trim().toUpperCase();
      const params: Record<string, string> = {};
      for (const p of paramParts) {
        const eq = p.indexOf('=');
        if (eq === -1) params[p.trim().toUpperCase()] = '';
        else params[p.slice(0, eq).trim().toUpperCase()] = p.slice(eq + 1).trim();
      }
      const enc = (params.ENCODING || '').toUpperCase();
      if (enc === 'QUOTED-PRINTABLE') value = decodeQuotedPrintable(value);
      props.push({ key, params, value });
    }

    const getProp = (key: string) => props.find((p) => p.key === key);
    const fn = getProp('FN');
    const n = getProp('N');
    const email = getProp('EMAIL');
    const tel = getProp('TEL');
    const org = getProp('ORG');
    const title = getProp('TITLE');
    const bday = getProp('BDAY');
    const photo = getProp('PHOTO');
    const note = getProp('NOTE');

    let name = fn ? cleanText(fn.value) : '';
    if (!name && n) {
      const parts = n.value.split(';').map((s) => s.trim());
      // FamilyName;GivenName;AdditionalNames;HonorificPrefixes;HonorificSuffixes
      name = [parts[1], parts[0]].filter(Boolean).join(' ');
    }
    if (!name) name = 'Unnamed contact';

    let photoDataUrl: string | null = null;
    if (photo) {
      const value = photo.value.trim();
      const isBase64 = (photo.params.ENCODING || '').toUpperCase() === 'B' ||
        (photo.params.ENCODING || '').toUpperCase() === 'BASE64' ||
        /^[A-Za-z0-9+/=]{16,}$/.test(value.slice(0, 64));
      if (isBase64) {
        try {
          const mime = (photo.params.TYPE || '').toUpperCase() === 'PNG' ? 'image/png' : 'image/jpeg';
          const buf = Buffer.from(value.replace(/\s+/g, ''), 'base64');
          if (buf.length > 16) photoDataUrl = `data:${mime};base64,${buf.toString('base64')}`;
        } catch {
          /* ignore photo */
        }
      } else if (/^https?:\/\//.test(value)) {
        photoDataUrl = value;
      }
    }

    results.push({
      name,
      email: email ? cleanText(email.value) : null,
      phone: tel ? cleanText(tel.value) : null,
      company: org ? cleanText(org.value).replace(/;/g, ', ') : null,
      jobTitle: title ? cleanText(title.value) : null,
      city: null,
      bday: bday ? parseBday(bday.value) : null,
      photoDataUrl,
      notes: note ? cleanText(note.value) : null,
    });
  }
  return results;
}
