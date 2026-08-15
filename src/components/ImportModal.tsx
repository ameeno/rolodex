import { useRef, useState } from 'react'
import { Upload, FileText } from 'lucide-react'
import Modal from './Modal'
import type { Person, PersonInput } from '../../shared/types'
import { get, post } from '../api'
import { parseCsv, parseVcf, mapCsvRows, detectDuplicates, type ImportMapping } from '../../shared/import'
import { useToast } from './Toast'
import { fullName } from '../lib/format'

type Step = 'pick' | 'map' | 'preview'

const MAPPING_FIELDS: { key: keyof ImportMapping; label: string }[] = [
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'company', label: 'Company' },
  { key: 'job_title', label: 'Job title' },
  { key: 'city', label: 'City' },
  { key: 'time_zone', label: 'Time zone' },
  { key: 'tags', label: 'Tags' },
  { key: 'notes', label: 'Notes' },
]

function guessMapping(headers: string[]): ImportMapping {
  const g: Partial<ImportMapping> = {}
  const lower = headers.map((h) => h.toLowerCase())
  const pick = (keys: string[]): string => {
    for (const k of keys) {
      const idx = lower.findIndex((h) => h.includes(k) || k.includes(h))
      if (idx >= 0) return headers[idx]
    }
    return ''
  }
  g.first_name = pick(['first name', 'first_name', 'fname', 'given name', 'first'])
  g.last_name = pick(['last name', 'last_name', 'lname', 'family name', 'surname', 'last'])
  g.email = pick(['email', 'e-mail', 'mail'])
  g.phone = pick(['phone', 'telephone', 'tel', 'mobile'])
  g.company = pick(['company', 'organization', 'org', 'organisation'])
  g.job_title = pick(['job title', 'title', 'role', 'position'])
  g.city = pick(['city', 'town', 'location'])
  g.time_zone = pick(['time zone', 'timezone', 'tz'])
  g.tags = pick(['tags', 'tag', 'categories'])
  g.notes = pick(['notes', 'note', 'comment'])
  return {
    first_name: g.first_name ?? '',
    last_name: g.last_name ?? '',
    email: g.email ?? '',
    phone: g.phone ?? '',
    company: g.company ?? '',
    job_title: g.job_title ?? '',
    city: g.city ?? '',
    time_zone: g.time_zone ?? '',
    tags: g.tags ?? '',
    notes: g.notes ?? '',
  }
}

interface PreviewRow {
  index: number
  person: PersonInput
  duplicateOf: number | undefined
}

export default function ImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('pick')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<ImportMapping | null>(null)
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([])
  const [rows, setRows] = useState<PreviewRow[]>([])
  const [included, setIncluded] = useState<Record<number, boolean>>({})
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (file: File) => {
    setError('')
    const text = await file.text()
    setFileName(file.name)
    const isVcf = file.name.toLowerCase().endsWith('.vcf') || text.trimStart().startsWith('BEGIN:VCARD')
    if (isVcf) {
      const parsed = parseVcf(text)
      if (parsed.length === 0) {
        setError('No people found in that vCard file.')
        return
      }
      await showPreview(parsed)
    } else {
      const { headers: hs, rows: rs } = parseCsv(text)
      if (rs.length === 0) {
        setError('No data rows found in that CSV file.')
        return
      }
      setHeaders(hs)
      setMapping(guessMapping(hs))
      setCsvRows(rs)
      setRows([])
      setStep('map')
    }
  }

  const showPreview = async (people: PersonInput[]) => {
    try {
      const existingPeople = await get<Person[]>('/api/people')
      const dups = detectDuplicates(people, existingPeople)
      const preview: PreviewRow[] = people.map((person, index) => ({
        index,
        person,
        duplicateOf: dups[index],
      }))
      const inc: Record<number, boolean> = {}
      preview.forEach((r) => {
        inc[r.index] = r.duplicateOf === undefined
      })
      setRows(preview)
      setIncluded(inc)
      setStep('preview')
    } catch {
      setError('Could not check for duplicates.')
    }
  }

  const proceedFromMap = async () => {
    if (!mapping) return
    const people = mapCsvRows(csvRows, mapping)
    if (people.length === 0) {
      setError('No rows mapped to importable people. Map at least a name column.')
      return
    }
    await showPreview(people)
  }

  const doImport = async () => {
    setImporting(true)
    setError('')
    try {
      const people = rows.filter((r) => included[r.index]).map((r) => r.person)
      if (people.length === 0) {
        toast('No rows selected to import', 'error')
        setImporting(false)
        return
      }
      const res = await post<{ created: Person[]; duplicate_count: number }>('/api/import', { people })
      toast(`Imported ${res.created.length} people`)
      onImported()
      onClose()
    } catch (e) {
      setError((e as Error).message)
      setImporting(false)
    }
  }

  const dupCount = rows.filter((r) => r.duplicateOf !== undefined).length
  const inclCount = rows.filter((r) => included[r.index]).length

  return (
    <Modal
      title="Import people"
      onClose={onClose}
      wide
      footer={
        step === 'preview' ? (
          <>
            {error && <span className="text-sm" style={{ color: 'var(--red)', marginRight: 'auto' }}>{error}</span>}
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={doImport} disabled={importing || inclCount === 0}>
              {importing ? 'Importing…' : `Import ${inclCount} person${inclCount === 1 ? '' : 's'}`}
            </button>
          </>
        ) : step === 'map' ? (
          <>
            {error && <span className="text-sm" style={{ color: 'var(--red)', marginRight: 'auto' }}>{error}</span>}
            <button className="btn" onClick={() => setStep('pick')}>
              Back
            </button>
            <button className="btn btn-primary" onClick={proceedFromMap}>
              Continue
            </button>
          </>
        ) : undefined
      }
    >
      {step === 'pick' && (
        <div>
          <p className="text-muted" style={{ marginTop: 0 }}>
            Import people from a <b>CSV</b> or a <b>vCard (.vcf)</b> file. You'll map the columns and preview
            everything before anything is added. Likely duplicates are flagged, never silently created.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.vcf,text/csv,text/vcard,.txt"
            style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0]!)}
          />
          <div
            className="panel"
            style={{
              padding: 40,
              textAlign: 'center',
              borderStyle: 'dashed',
              cursor: 'pointer',
            }}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={34} color="var(--gray-400)" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 600 }}>Click to choose a file</div>
            <div className="text-sm text-muted">CSV or vCard (.vcf)</div>
          </div>
          {error && <p className="text-sm" style={{ color: 'var(--red)' }}>{error}</p>}
        </div>
      )}

      {step === 'map' && mapping && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <FileText size={16} color="var(--gray-400)" />
            <span className="text-sm text-muted">
              <b>{fileName}</b> · match each field to a column
            </span>
          </div>
          {MAPPING_FIELDS.map((f) => (
            <div key={f.key} className="import-map-row">
              <span style={{ fontWeight: 600 }}>{f.label}</span>
              <select
                className="select"
                value={mapping[f.key] ?? ''}
                onChange={(e) => setMapping((m) => (m ? { ...m, [f.key]: e.target.value } : m))}
              >
                <option value="">— none —</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          ))}
          {error && <p className="text-sm" style={{ color: 'var(--red)' }}>{error}</p>}
        </div>
      )}

      {step === 'preview' && (
        <div>
          <div className="text-sm text-muted mb-2">
            Found <b>{rows.length}</b> people{dupCount > 0 && <> · <b style={{ color: '#8a6200' }}>{dupCount} likely duplicate{dupCount === 1 ? '' : 's'}</b> left unticked for you to review</>}.
            Tick any you'd like to add anyway.
          </div>
          <div className="import-preview">
            {rows.map((r) => (
              <div key={r.index} className={`preview-row${r.duplicateOf !== undefined ? ' dup' : ''}`}>
                <input
                  type="checkbox"
                  checked={included[r.index] ?? false}
                  onChange={(e) => setIncluded((inc) => ({ ...inc, [r.index]: e.target.checked }))}
                />
                <span className="p-name">{fullName(r.person.first_name, r.person.last_name) || 'Unknown'}</span>
                {r.person.email && <span className="p-email">{r.person.email}</span>}
                {r.person.company && <span className="p-email">{r.person.company}</span>}
                {r.duplicateOf !== undefined && <span className="dup-tag">likely duplicate</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  )
}
