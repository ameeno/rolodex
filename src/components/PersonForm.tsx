import { useEffect, useState } from 'react';
import { CADENCE_PRESETS, CIRCLES, CIRCLE_LABELS } from '../../shared/logic';
import type { Circle, PersonDetail, PersonSummary } from '../../shared/types';
import Modal from './Modal';
import PhotoInput from './PhotoInput';

export interface PersonFormValues {
  name: string;
  email: string;
  phone: string;
  jobTitle: string;
  company: string;
  city: string;
  timezone: string;
  circle: Circle;
  cadence: 'default' | number;
  checkinsEnabled: boolean;
  snoozeUntil: string;
  metWhere: string;
  metWhen: string;
  notes: string;
  tags: string;
  photo: string | null;
}

export function emptyForm(): PersonFormValues {
  return {
    name: '',
    email: '',
    phone: '',
    jobTitle: '',
    company: '',
    city: '',
    timezone: '',
    circle: 'close',
    cadence: 'default',
    checkinsEnabled: true,
    snoozeUntil: '',
    metWhere: '',
    metWhen: '',
    notes: '',
    tags: '',
    photo: null,
  };
}

export function formFromPerson(p: PersonSummary | PersonDetail): PersonFormValues {
  return {
    name: p.name,
    email: p.email ?? '',
    phone: p.phone ?? '',
    jobTitle: p.jobTitle ?? '',
    company: p.company ?? '',
    city: p.city ?? '',
    timezone: p.timezone ?? '',
    circle: p.circle,
    cadence: p.cadenceOverrideDays == null ? 'default' : p.cadenceOverrideDays,
    checkinsEnabled: p.checkinsEnabled,
    snoozeUntil: p.snoozeUntil ?? '',
    metWhere: p.metWhere ?? '',
    metWhen: p.metWhen ?? '',
    notes: p.notes ?? '',
    tags: (p.tags ?? []).join(', '),
    photo: null,
  };
}

export function payloadFromForm(f: PersonFormValues) {
  return {
    name: f.name.trim(),
    email: f.email.trim() || null,
    phone: f.phone.trim() || null,
    jobTitle: f.jobTitle.trim() || null,
    company: f.company.trim() || null,
    city: f.city.trim() || null,
    timezone: f.timezone.trim() || null,
    circle: f.circle,
    cadenceOverrideDays: f.cadence === 'default' ? null : Number(f.cadence),
    checkinsEnabled: f.checkinsEnabled,
    snoozeUntil: f.snoozeUntil || null,
    metWhere: f.metWhere.trim() || null,
    metWhen: f.metWhen.trim() || null,
    notes: f.notes.trim() || null,
    tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
    ...(f.photo ? { photo: f.photo } : {}),
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
  initial: PersonFormValues;
  title: string;
  submitLabel: string;
  onSubmit: (payload: Record<string, unknown>) => void;
  busy?: boolean;
  error?: string | null;
}

export default function PersonForm({ open, onClose, initial, title, submitLabel, onSubmit, busy, error }: Props) {
  const [form, setForm] = useState<PersonFormValues>(initial);
  useEffect(() => {
    if (open) setForm(initial);
  }, [open, initial]);

  const set = <K extends keyof PersonFormValues>(key: K, value: PersonFormValues[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <Modal open={open} onClose={onClose} title={title} wide>
      <form
        className="person-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(payloadFromForm(form));
        }}
      >
        <div className="form-grid">
          <PhotoInput name={form.name} value={form.photo} onChange={(v) => set('photo', v)} />
          <div className="form-grid-fields">
            <label className="field">
              <span>Name *</span>
              <input required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" />
            </label>
            <div className="form-row">
              <label className="field">
                <span>Email</span>
                <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@example.com" />
              </label>
              <label className="field">
                <span>Phone</span>
                <input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 555 0100" />
              </label>
            </div>
            <div className="form-row">
              <label className="field">
                <span>Job title</span>
                <input value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} />
              </label>
              <label className="field">
                <span>Company</span>
                <input value={form.company} onChange={(e) => set('company', e.target.value)} />
              </label>
            </div>
            <div className="form-row">
              <label className="field">
                <span>City</span>
                <input value={form.city} onChange={(e) => set('city', e.target.value)} />
              </label>
              <label className="field">
                <span>Time zone</span>
                <input value={form.timezone} onChange={(e) => set('timezone', e.target.value)} placeholder="Europe/London" />
              </label>
            </div>
          </div>
        </div>

        <div className="form-grid form-grid-plain">
          <label className="field">
            <span>Circle</span>
            <select value={form.circle} onChange={(e) => set('circle', e.target.value as Circle)}>
              {CIRCLES.map((c) => (
                <option key={c} value={c}>
                  {CIRCLE_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Check-in cadence</span>
            <select value={String(form.cadence)} onChange={(e) => set('cadence', e.target.value === 'default' ? 'default' : Number(e.target.value))}>
              {CADENCE_PRESETS.map((p) => (
                <option key={p.label} value={p.days == null ? 'default' : p.days}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Snooze until (optional)</span>
            <input type="date" value={form.snoozeUntil} onChange={(e) => set('snoozeUntil', e.target.value)} />
          </label>
          <label className="field">
            <span>Tags</span>
            <input value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="family, cycling, work" />
          </label>
        </div>

        <div className="form-grid form-grid-plain">
          <label className="field">
            <span>Where you met</span>
            <input value={form.metWhere} onChange={(e) => set('metWhere', e.target.value)} />
          </label>
          <label className="field">
            <span>When you met</span>
            <input value={form.metWhen} onChange={(e) => set('metWhen', e.target.value)} placeholder="e.g. March 2016" />
          </label>
        </div>

        <label className="field">
          <span>Notes</span>
          <textarea rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>

        <label className="check-field">
          <input type="checkbox" checked={form.checkinsEnabled} onChange={(e) => set('checkinsEnabled', e.target.checked)} />
          <span>Remind me to check in with this person</span>
        </label>

        {error && <p className="field-error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !form.name.trim()}>
            {busy ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
