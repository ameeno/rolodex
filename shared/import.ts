import Papa from 'papaparse'
import vcf from 'vcf'
import type { Person, PersonInput } from './types'
import type { VCard } from 'vcf'

export interface ParsedCsv {
  headers: string[]
  rows: Record<string, string>[]
}

export function parseCsv(text: string): ParsedCsv {
  const res = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  })
  const rows = (res.data ?? []).filter(
    (r) => r && Object.values(r).some((v) => (v ?? '').toString().trim() !== ''),
  )
  return { headers: res.meta.fields ?? [], rows }
}

function clean(s: unknown): string | null {
  if (s == null) return null
  const v = String(s).trim()
  return v === '' ? null : v
}

export interface ImportMapping {
  first_name: string
  last_name: string
  email: string
  phone: string
  company: string
  job_title: string
  city: string
  time_zone: string
  tags: string
  notes: string
}

export function mapCsvRows(
  rows: Record<string, string>[],
  mapping: ImportMapping,
): PersonInput[] {
  return rows
    .map((row) => {
      const first = clean(row[mapping.first_name] ?? '')
      const last = clean(row[mapping.last_name] ?? '')
      const email = clean(row[mapping.email] ?? '')
      const tagsRaw = mapping.tags ? clean(row[mapping.tags] ?? '') : null
      const tags = tagsRaw
        ? tagsRaw.split(/[,;]/).map((t) => t.trim()).filter(Boolean)
        : []
      return {
        first_name: first ?? '',
        last_name: last ?? '',
        email: email || null,
        phone: clean(row[mapping.phone] ?? '') || null,
        company: clean(row[mapping.company] ?? '') || null,
        job_title: clean(row[mapping.job_title] ?? '') || null,
        city: clean(row[mapping.city] ?? '') || null,
        time_zone: clean(row[mapping.time_zone] ?? '') || null,
        tags,
        notes: clean(row[mapping.notes] ?? '') || null,
      }
    })
    .filter((p) => p.first_name || p.last_name || p.email || p.phone)
}

function vcardName(card: VCard): { first: string; last: string } {
  const data = card.data
  const n = data.n ? String(data.n.valueOf()) : ''
  if (n && n.includes(';')) {
    const parts = n.split(';')
    return { last: parts[0] ?? '', first: parts[1] ?? '' }
  }
  const fn = data.fn ? String(data.fn.valueOf()) : ''
  const bits = fn.trim().split(/\s+/)
  if (bits.length === 0) return { first: '', last: '' }
  const last = bits.pop() ?? ''
  return { first: bits.join(' '), last }
}

export function parseVcf(text: string): PersonInput[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n/g, '\r\n')
  let cards: VCard[]
  try {
    cards = vcf.parse(normalized)
  } catch {
    return []
  }
  return cards
    .map((card) => {
      const data = card.data
      const g = (k: string): string | null => {
        const p = data[k]
        if (!p) return null
        const v = String(p.valueOf()).trim()
        return v === '' ? null : v
      }
      const { first, last } = vcardName(card)
      return {
        first_name: first,
        last_name: last,
        email: g('email'),
        phone: g('tel'),
        company: g('org'),
        job_title: g('title'),
        city: g('adr') || null,
        notes: g('note') || null,
      }
    })
    .filter((p) => p.first_name || p.last_name || p.email || p.phone)
}

export function normalizeEmail(s?: string | null): string {
  return (s ?? '').toLowerCase().trim()
}

export function normalizePhone(s?: string | null): string {
  return (s ?? '').replace(/[^0-9]/g, '')
}

export function normalizeName(first?: string, last?: string): string {
  return `${first ?? ''} ${last ?? ''}`.toLowerCase().replace(/\s+/g, ' ').trim()
}

/**
 * Returns a map from candidate index to the existing person id it likely
 * duplicates. Matching signals, strongest first: email, phone, full name.
 */
export function detectDuplicates(
  candidates: PersonInput[],
  existing: Person[],
): Record<number, number> {
  const byEmail = new Map<string, number>()
  const byPhone = new Map<string, number>()
  const byName = new Map<string, number>()
  for (const p of existing) {
    const email = normalizeEmail(p.email)
    if (email) byEmail.set(email, p.id)
    const phone = normalizePhone(p.phone)
    if (phone.length >= 7) byPhone.set(phone, p.id)
    const name = normalizeName(p.first_name, p.last_name)
    if (name.length >= 3) byName.set(name, p.id)
  }
  const result: Record<number, number> = {}
  candidates.forEach((c, i) => {
    const email = normalizeEmail(c.email)
    if (email && byEmail.has(email)) {
      result[i] = byEmail.get(email)!
      return
    }
    const phone = normalizePhone(c.phone)
    if (phone.length >= 7 && byPhone.has(phone)) {
      result[i] = byPhone.get(phone)!
      return
    }
    const name = normalizeName(c.first_name, c.last_name)
    if (name.length >= 3 && byName.has(name)) {
      result[i] = byName.get(name)!
      return
    }
  })
  return result
}
