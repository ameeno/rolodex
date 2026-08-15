import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import { ConfirmDialog } from '../../components/Modal';
import { IMPORTANT_DATE_LABELS, nextOccurrence } from '../../../shared/logic';
import { useToast } from '../../components/Toast';
import { formatAgeText, formatDateShort } from '../../format';
import type { ImportantDateType, PersonDetail } from '../../../shared/types';

const TYPES: { value: ImportantDateType; label: string }[] = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'work_anniversary', label: 'Work anniversary' },
  { value: 'child_birthday', label: "Child's birthday" },
  { value: 'other', label: 'Other' },
];

export default function PersonDates({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['person', person.id] });
    qc.invalidateQueries({ queryKey: ['calendar'] });
    qc.invalidateQueries({ queryKey: ['today'] });
  };

  const [type, setType] = useState<ImportantDateType>('birthday');
  const [label, setLabel] = useState('');
  const [month, setMonth] = useState('1');
  const [day, setDay] = useState('1');
  const [year, setYear] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [deleting, setDeleting] = useState<any | null>(null);

  const create = useMutation({
    mutationFn: () =>
      api.post('/api/people/' + person.id + '/dates', {
        type,
        label: type === 'other' ? label : null,
        month: Number(month),
        day: Number(day),
        year: year ? Number(year) : null,
      }),
    onSuccess: () => {
      invalidate();
      setLabel('');
      setYear('');
      toast('Date added');
    },
  });

  const update = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.put('/api/dates/' + editing.id, payload),
    onSuccess: () => {
      invalidate();
      setEditing(null);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del('/api/dates/' + id),
    onSuccess: (_d, id) => {
      invalidate();
      setDeleting(null);
      const d = dates.find((x) => x.id === id);
      toast('Date removed', {
        duration: 8000,
        action: d
          ? {
              label: 'Undo',
              onClick: () =>
                api
                  .post('/api/people/' + person.id + '/dates', {
                    type: d.type,
                    label: d.label,
                    month: d.month,
                    day: d.day,
                    year: d.year,
                  })
                  .then(() => invalidate()),
            }
          : undefined,
      });
    },
  });

  const dates = [...person.importantDates]
    .map((d) => ({ ...d, occ: nextOccurrence(d.month, d.day, d.year) }))
    .sort((a, b) => (a.occ.date < b.occ.date ? -1 : 1));

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <h2>Important dates</h2>
        </div>
      </div>

      {dates.length === 0 ? (
        <EmptyState title="No dates yet">Birthdays, anniversaries, work anniversaries — add one below.</EmptyState>
      ) : (
        <ul className="dates-list">
          {dates.map((d) => (
            <li key={d.id} className="dates-row">
              <div className="dates-badge">{d.month + '/' + d.day}</div>
              <div className="dates-info">
                <strong>{IMPORTANT_DATE_LABELS[d.type] ?? d.label ?? d.type}</strong>
                <span className="muted small">
                  {d.label && d.type !== 'other' ? d.label + ' · ' : ''}
                  {formatDateShort(d.occ.date)}
                  {d.occ.shifted && d.month === 2 && d.day === 29 ? ' (celebrated Feb 28 this year)' : ''}
                  {d.year ? ' · born ' + d.year : ''}
                </span>
                {formatAgeText(d.occ.age, d.occ.isMilestone) && (
                  <span className={'age-text' + (d.occ.isMilestone ? ' age-milestone' : '')}>
                    {formatAgeText(d.occ.age, d.occ.isMilestone)}
                  </span>
                )}
              </div>
              <div className="cell-actions">
                <button
                  className="icon-button"
                  onClick={() =>
                    setEditing({
                      id: d.id,
                      type: d.type,
                      label: d.label ?? '',
                      month: d.month,
                      day: d.day,
                      year: d.year ?? '',
                    })
                  }
                >
                  <Pencil size={14} />
                </button>
                <button className="icon-button danger" onClick={() => setDeleting(d)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <div className="date-form editing">
          <h3 className="panel-title-text">Edit date</h3>
          <div className="form-row">
            <label className="field">
              <span>Type</span>
              <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Label (for "Other")</span>
              <input value={editing.label} onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span>Month</span>
              <input type="number" min={1} max={12} value={editing.month} onChange={(e) => setEditing({ ...editing, month: Number(e.target.value) })} />
            </label>
            <label className="field">
              <span>Day</span>
              <input type="number" min={1} max={31} value={editing.day} onChange={(e) => setEditing({ ...editing, day: Number(e.target.value) })} />
            </label>
            <label className="field">
              <span>Year (optional)</span>
              <input type="number" value={editing.year} onChange={(e) => setEditing({ ...editing, year: e.target.value })} placeholder="e.g. 1990" />
            </label>
          </div>
          <div className="modal-actions">
            <button className="btn" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() =>
                update.mutate({
                  type: editing.type,
                  label: editing.label || null,
                  month: Number(editing.month),
                  day: Number(editing.day),
                  year: editing.year === '' ? null : Number(editing.year),
                })
              }
            >
              Save changes
            </button>
          </div>
        </div>
      ) : (
        <div className="date-form">
          <h3 className="panel-title-text">Add a date</h3>
          <div className="form-row">
            <label className="field">
              <span>Type</span>
              <select value={type} onChange={(e) => setType(e.target.value as ImportantDateType)}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            {type === 'other' && (
              <label className="field">
                <span>Label</span>
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Gotcha day" />
              </label>
            )}
          </div>
          <div className="form-row">
            <label className="field">
              <span>Month</span>
              <input type="number" min={1} max={12} value={month} onChange={(e) => setMonth(e.target.value)} />
            </label>
            <label className="field">
              <span>Day</span>
              <input type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
            <label className="field">
              <span>Year (optional)</span>
              <input type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g. 1990" />
            </label>
          </div>
          <button className="btn btn-primary" disabled={create.isPending} onClick={() => create.mutate()}>
            <Plus size={15} /> Add date
          </button>
        </div>
      )}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        title="Delete date"
        message={deleting ? 'Delete this important date?' : ''}
        confirmLabel="Delete"
      />
    </div>
  );
}
