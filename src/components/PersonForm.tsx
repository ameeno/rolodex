import { useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import Modal from './Modal'
import Field from './Field'
import Avatar from './Avatar'
import type { Person, PersonInput, Circle } from '../../shared/types'
import { CIRCLES, CIRCLE_LABELS, CADENCES, CADENCE_LABELS } from '../../shared/constants'
import { post, put } from '../api'
import { readImageFile } from '../lib/photo'
import { useToast } from './Toast'

interface PersonFormProps {
  person?: Person | null
  onClose: () => void
  onSaved: (person: Person) => void
}

export default function PersonForm({ person, onClose, onSaved }: PersonFormProps) {
  const isEdit = !!person
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    first_name: person?.first_name ?? '',
    last_name: person?.last_name ?? '',
    photo: (person?.photo as string | null) ?? null,
    email: person?.email ?? '',
    phone: person?.phone ?? '',
    job_title: person?.job_title ?? '',
    company: person?.company ?? '',
    city: person?.city ?? '',
    time_zone: person?.time_zone ?? '',
    circle: (person?.circle ?? 'inner') as Circle,
    cadence_override: person?.cadence_override ?? '',
    snooze_until: person?.snooze_until ?? '',
    how_met: person?.how_met ?? '',
    where_met: person?.where_met ?? '',
    when_met: person?.when_met ?? '',
    notes: person?.notes ?? '',
    tags: (person?.tags ?? []).join(', '),
  })

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const dataUrl = await readImageFile(file)
      set('photo', dataUrl)
    } catch {
      toast('Could not read that image', 'error')
    }
  }

  const submit = async () => {
    if (!form.first_name.trim()) {
      setError('First name is required')
      return
    }
    setSaving(true)
    setError('')
    const payload: PersonInput = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      photo: form.photo,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      job_title: form.job_title.trim() || null,
      company: form.company.trim() || null,
      city: form.city.trim() || null,
      time_zone: form.time_zone.trim() || null,
      circle: form.circle,
      cadence_override: (form.cadence_override || null) as PersonInput['cadence_override'],
      snooze_until: form.snooze_until || null,
      how_met: form.how_met.trim() || null,
      where_met: form.where_met.trim() || null,
      when_met: form.when_met.trim() || null,
      notes: form.notes.trim() || null,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    }
    try {
      if (isEdit) {
        const updated = await put<Person>(`/api/people/${person!.id}`, payload)
        onSaved(updated)
      } else {
        const created = await post<Person>('/api/people', payload)
        onSaved(created)
      }
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  const photoPreview = form.photo ? (
    <Avatar first={form.first_name} last={form.last_name} photo={form.photo} name="photo" size="md" />
  ) : null

  return (
    <Modal
      title={isEdit ? 'Edit person' : 'Add person'}
      onClose={onClose}
      wide
      footer={
        <>
          {error && <span className="text-sm" style={{ color: 'var(--red)', marginRight: 'auto' }}>{error}</span>}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add person'}
          </button>
        </>
      }
    >
      <div className="flex items-center gap-3 mb-3">
        {photoPreview ?? <Avatar first={form.first_name} last={form.last_name} size="md" />}
        <div className="flex gap-1 items-center">
          <button className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={14} />
            {form.photo ? 'Change photo' : 'Upload photo'}
          </button>
          {form.photo && (
            <button className="btn btn-sm btn-ghost" onClick={() => set('photo', null)}>
              <X size={14} />
              Remove
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </div>
      </div>

      <div className="field-row">
        <Field label="First name *">
          <input className="input" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
        </Field>
        <Field label="Last name">
          <input className="input" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
        </Field>
      </div>

      <div className="field-row">
        <Field label="Email">
          <input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field label="Phone">
          <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        </Field>
      </div>

      <div className="field-row">
        <Field label="Job title">
          <input className="input" value={form.job_title} onChange={(e) => set('job_title', e.target.value)} />
        </Field>
        <Field label="Company">
          <input className="input" value={form.company} onChange={(e) => set('company', e.target.value)} />
        </Field>
      </div>

      <div className="field-row">
        <Field label="City">
          <input className="input" value={form.city} onChange={(e) => set('city', e.target.value)} />
        </Field>
        <Field label="Time zone">
          <input className="input" value={form.time_zone} onChange={(e) => set('time_zone', e.target.value)} placeholder="e.g. Europe/London" />
        </Field>
      </div>

      <div className="field-row-3">
        <Field label="Circle">
          <select className="select" value={form.circle} onChange={(e) => set('circle', e.target.value as Circle)}>
            {CIRCLES.map((c) => (
              <option key={c} value={c}>
                {CIRCLE_LABELS[c]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Check-in cadence">
          <select
            className="select"
            value={form.cadence_override}
            onChange={(e) => set('cadence_override', e.target.value)}
          >
            <option value="">Default for circle</option>
            {CADENCES.map((c) => (
              <option key={c} value={c}>
                {CADENCE_LABELS[c]}
              </option>
            ))}
            <option value="off">Check-ins off</option>
          </select>
        </Field>
        <Field label="Snooze until">
          <input className="input" type="date" value={form.snooze_until} onChange={(e) => set('snooze_until', e.target.value)} />
        </Field>
      </div>

      <div className="field-row">
        <Field label="How you met">
          <input className="input" value={form.how_met} onChange={(e) => set('how_met', e.target.value)} />
        </Field>
        <Field label="Where you met">
          <input className="input" value={form.where_met} onChange={(e) => set('where_met', e.target.value)} />
        </Field>
      </div>

      <Field label="When you met">
        <input className="input" value={form.when_met} onChange={(e) => set('when_met', e.target.value)} placeholder="e.g. 2016 or Summer 2016" />
      </Field>

      <Field label="Tags">
        <input className="input" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="family, university, cycling" />
      </Field>

      <Field label="Notes">
        <textarea className="textarea" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
    </Modal>
  )
}
