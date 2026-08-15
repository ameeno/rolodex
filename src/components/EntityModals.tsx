import { useState } from 'react'
import Modal from './Modal'
import Field from './Field'
import type {
  ImportantDateKind,
  PersonWithMeta,
} from '../../shared/types'
import {
  DATE_KINDS,
  DATE_KIND_LABELS,
  INTERACTION_TYPES,
  INTERACTION_LABELS,
} from '../../shared/constants'
import { CONNECTION_LABELS } from '../../shared/connections'
import { post, patch } from '../api'
import { useToast } from './Toast'
import { fullName } from '../lib/format'

interface ModalProps {
  person: PersonWithMeta
  onClose: () => void
  onSaved: () => void
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

export function InteractionModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [type, setType] = useState('call')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/interactions`, { type, date, notes })
      toast(`Logged a ${INTERACTION_LABELS[type as keyof typeof INTERACTION_LABELS]}`)
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title={`Log interaction with ${fullName(person.first_name, person.last_name)}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Log interaction'}</button>
        </>
      }
    >
      <Field label="Type">
        <div className="flex gap-1 wrap">
          {INTERACTION_TYPES.map((t) => (
            <button
              key={t}
              className={`btn btn-sm ${type === t ? 'btn-primary' : ''}`}
              onClick={() => setType(t)}
            >
              {INTERACTION_LABELS[t]}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Date">
        <input className="input" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="What you talked about">
        <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catch-up, what's new, plans…" />
      </Field>
    </Modal>
  )
}

export function NewsModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [date, setDate] = useState(today())
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!content.trim()) return
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/news`, { date, content })
      toast('News added')
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Add news"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !content.trim()}>{saving ? 'Saving…' : 'Add news'}</button>
        </>
      }
    >
      <Field label="Date">
        <input className="input" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="What's new with them">
        <textarea className="textarea" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Started a new job, moved house, baby due…" autoFocus />
      </Field>
    </Modal>
  )
}

export function FactModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!content.trim()) return
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/facts`, { content })
      toast('Fact remembered')
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Remember a fact"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !content.trim()}>{saving ? 'Saving…' : 'Save fact'}</button>
        </>
      }
    >
      <Field label="Fact worth remembering">
        <textarea className="textarea" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Allergic to shellfish · Partner is Sam · Supports Arsenal" autoFocus />
      </Field>
    </Modal>
  )
}

export function DateModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [kind, setKind] = useState<ImportantDateKind>('birthday')
  const [label, setLabel] = useState('')
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    const m = Number(month)
    const dd = Number(day)
    if (!m || !dd || m < 1 || m > 12 || dd < 1 || dd > 31) {
      toast('Enter a valid month and day', 'error')
      return
    }
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/dates`, {
        kind,
        label: label.trim() || DATE_KIND_LABELS[kind],
        year: year ? Number(year) : null,
        month: m,
        day: dd,
      })
      toast('Date added')
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Add an important date"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Add date'}</button>
        </>
      }
    >
      <Field label="Kind">
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value as ImportantDateKind)}>
          {DATE_KINDS.map((k) => (
            <option key={k} value={k}>{DATE_KIND_LABELS[k]}</option>
          ))}
        </select>
      </Field>
      <Field label="Label">
        <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={DATE_KIND_LABELS[kind]} />
      </Field>
      <div className="field-row-3">
        <Field label="Month">
          <input className="input" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(e.target.value)} />
        </Field>
        <Field label="Day">
          <input className="input" type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field label="Year (optional)">
          <input className="input" type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g. 1984" />
        </Field>
      </div>
      <p className="text-sm text-muted mt-1" style={{ marginBottom: 0 }}>
        Leave the year blank if you don't know it — we'll just remember the month and day.
      </p>
    </Modal>
  )
}

export function GiftModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [status, setStatus] = useState<'idea' | 'given' | 'received'>('idea')
  const [name, setName] = useState('')
  const [occasion, setOccasion] = useState('')
  const [date, setDate] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!name.trim()) return
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/gifts`, {
        status,
        name,
        occasion: occasion || null,
        date: date || null,
      })
      toast('Gift saved')
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Add a gift"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !name.trim()}>{saving ? 'Saving…' : 'Save gift'}</button>
        </>
      }
    >
      <Field label="Status">
        <div className="flex gap-1 wrap">
          {(['idea', 'given', 'received'] as const).map((s) => (
            <button key={s} className={`btn btn-sm ${status === s ? 'btn-primary' : ''}`} onClick={() => setStatus(s)}>
              {s === 'idea' ? 'Idea' : s === 'given' ? 'Given' : 'Received'}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Gift">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Espresso machine" autoFocus />
      </Field>
      <div className="field-row">
        <Field label="Occasion">
          <input className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="Birthday" />
        </Field>
        <Field label="Date">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function ReminderModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [content, setContent] = useState('')
  const [due, setDue] = useState(today())
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!content.trim()) return
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/reminders`, { content, due_date: due })
      toast('Reminder set')
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Set a reminder"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !content.trim()}>{saving ? 'Saving…' : 'Set reminder'}</button>
        </>
      }
    >
      <Field label="Reminder">
        <input className="input" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Call about the wedding invite" autoFocus />
      </Field>
      <Field label="Due date">
        <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
    </Modal>
  )
}

export function ConnectionModal({
  person,
  allPeople,
  onClose,
  onSaved,
}: ModalProps & { allPeople: PersonWithMeta[] }) {
  const { toast } = useToast()
  const others = allPeople.filter((p) => p.id !== person.id)
  const [otherId, setOtherId] = useState<number | ''>('')
  const [label, setLabel] = useState('friend')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!otherId) return
    setSaving(true)
    try {
      await post(`/api/people/${person.id}/connections`, { other_person_id: otherId, label })
      toast('Connection added')
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Add a connection"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !otherId}>{saving ? 'Saving…' : 'Add connection'}</button>
        </>
      }
    >
      <Field label="Connected to">
        <select className="select" value={otherId} onChange={(e) => setOtherId(e.target.value === '' ? '' : Number(e.target.value))}>
          <option value="">Choose a person…</option>
          {others.map((p) => (
            <option key={p.id} value={p.id}>
              {fullName(p.first_name, p.last_name)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="They are my…">
        <div className="flex gap-1 wrap">
          {CONNECTION_LABELS.map((l) => (
            <button key={l} className={`btn btn-sm ${label === l ? 'btn-primary' : ''}`} onClick={() => setLabel(l)}>
              {l}
            </button>
          ))}
        </div>
      </Field>
    </Modal>
  )
}

export function SnoozeModal({ person, onClose, onSaved }: ModalProps) {
  const { toast } = useToast()
  const [until, setUntil] = useState(today())
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    try {
      await patch(`/api/people/${person.id}`, { snooze_until: until })
      toast('Snoozed until ' + until)
      onSaved()
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
      setSaving(false)
    }
  }

  return (
    <Modal
      title={`Snooze ${fullName(person.first_name, person.last_name)}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Snooze'}</button>
        </>
      }
    >
      <p className="text-muted" style={{ marginTop: 0 }}>
        They'll stay on your lists but stop nudging you until this date.
      </p>
      <Field label="Snooze until">
        <input className="input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
      </Field>
      {person.snooze_until && (
        <button
          className="btn btn-sm btn-ghost"
          onClick={async () => {
            await patch(`/api/people/${person.id}`, { snooze_until: null })
            toast('Snooze cleared')
            onSaved()
            onClose()
          }}
        >
          Clear current snooze
        </button>
      )}
    </Modal>
  )
}
