import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarClock, MoreHorizontal, Plus, Repeat, Trash2 } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import { ConfirmDialog } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { daysBetween, formatDate, todayISO } from '../../format';
import type { PersonDetail } from '../../../shared/types';

const REPEAT_LABELS: Record<string, string> = { none: 'No repeat', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };
const SNOOZE_OPTIONS = [
  { label: '1 day', days: 1 },
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '1 month', days: 30 },
];

export default function PersonReminders({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['person', person.id] });
    qc.invalidateQueries({ queryKey: ['today'] });
    qc.invalidateQueries({ queryKey: ['timeline'] });
  };

  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [repeat, setRepeat] = useState('none');
  const [deleting, setDeleting] = useState<any | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => api.post('/api/people/' + person.id + '/reminders', { text: text.trim(), dueDate, repeat }),
    onSuccess: () => {
      invalidate();
      setText('');
      toast('Reminder added');
    },
  });

  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => api.put('/api/reminders/' + id, { done }),
    onSuccess: (_d, v) => {
      invalidate();
      if (v.done) {
        const r = person.reminders.find((x) => x.id === v.id);
        if (r && r.repeat && r.repeat !== 'none') {
          toast('Completed — next one scheduled (' + REPEAT_LABELS[r.repeat].toLowerCase() + ')', { type: 'info' });
        } else {
          toast('Reminder completed');
        }
      }
    },
  });

  const snooze = useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      const iso = d.toISOString().slice(0, 10);
      return api.put('/api/reminders/' + id, { dueDate: iso });
    },
    onSuccess: () => {
      invalidate();
      setMenuFor(null);
      toast('Reminder snoozed', { type: 'info' });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del('/api/reminders/' + id),
    onSuccess: (_d, id) => {
      invalidate();
      setDeleting(null);
      const r = person.reminders.find((x) => x.id === id);
      toast('Reminder deleted', {
        duration: 8000,
        action: r
          ? {
              label: 'Undo',
              onClick: () =>
                api.post('/api/people/' + person.id + '/reminders', { text: r.text, dueDate: r.dueDate, repeat: r.repeat ?? 'none' }).then(() =>
                  invalidate(),
                ),
            }
          : undefined,
      });
    },
  });

  const reminders = [...person.reminders].sort((a, b) => Number(a.done) - Number(b.done) || (a.dueDate < b.dueDate ? -1 : 1));
  const today = todayISO();

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <Bell size={17} />
          <h2>Reminders</h2>
        </div>
      </div>

      {reminders.length === 0 ? (
        <EmptyState title="No reminders">
          Something you need to do about this person — with a due date, a repeat, and a done state.
        </EmptyState>
      ) : (
        <ul className="reminder-list">
          {reminders.map((r) => (
            <li key={r.id}>
              <div className={'reminder-row' + (r.done ? ' reminder-done' : '')}>
                <input
                  type="checkbox"
                  checked={r.done}
                  onChange={(e) => toggle.mutate({ id: r.id, done: e.target.checked })}
                  title={r.done ? 'Mark not done' : 'Mark done'}
                />
                <div className="reminder-info">
                  <div className="date-title">{r.text}</div>
                  <div className="muted small">
                    {formatDate(r.dueDate)}
                    {!r.done && (
                      <>
                        {' '}
                        ·{' '}
                        {daysBetween(r.dueDate, today) < 0
                          ? 'Overdue by ' + -daysBetween(r.dueDate, today) + 'd'
                          : daysBetween(r.dueDate, today) === 0
                            ? 'Due today'
                            : 'Due in ' + daysBetween(r.dueDate, today) + 'd'}
                      </>
                    )}
                    {r.repeat && r.repeat !== 'none' && (
                      <span className="repeat-badge" title="Repeats">
                        <Repeat size={11} /> {REPEAT_LABELS[r.repeat]}
                      </span>
                    )}
                  </div>
                </div>
                {!r.done && (
                  <div className="snooze-wrap">
                    <button className="icon-button" title="Snooze" onClick={() => setMenuFor(menuFor === r.id ? null : r.id)}>
                      <CalendarClock size={15} />
                    </button>
                    {menuFor === r.id && (
                      <div className="snooze-menu">
                        {SNOOZE_OPTIONS.map((o) => (
                          <button key={o.days} onClick={() => snooze.mutate({ id: r.id, days: o.days })}>
                            {o.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <button className="icon-button danger" onClick={() => setDeleting(r)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="date-form">
        <h3 className="panel-title-text">Add a reminder</h3>
        <div className="form-row">
          <label className="field">
            <span>Reminder</span>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Send birthday card" />
          </label>
          <label className="field">
            <span>Due date</span>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>
          <label className="field">
            <span>Repeat</span>
            <select value={repeat} onChange={(e) => setRepeat(e.target.value)}>
              {Object.entries(REPEAT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="btn btn-primary" disabled={create.isPending || !text.trim()} onClick={() => create.mutate()}>
          <Plus size={15} /> Add reminder
        </button>
      </div>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        title="Delete reminder"
        message={deleting ? 'Delete this reminder?' : ''}
        confirmLabel="Delete"
      />
    </div>
  );
}
