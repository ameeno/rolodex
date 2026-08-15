import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import { ConfirmDialog } from '../../components/Modal';
import { daysBetween, formatDate, todayISO } from '../../format';
import type { PersonDetail } from '../../../shared/types';

export default function PersonReminders({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['person', person.id] });
    qc.invalidateQueries({ queryKey: ['today'] });
    qc.invalidateQueries({ queryKey: ['timeline'] });
  };

  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [deleting, setDeleting] = useState<any | null>(null);

  const create = useMutation({
    mutationFn: () => api.post('/api/people/' + person.id + '/reminders', { text: text.trim(), dueDate }),
    onSuccess: () => {
      invalidate();
      setText('');
    },
  });

  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => api.put('/api/reminders/' + id, { done }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del('/api/reminders/' + id),
    onSuccess: () => {
      invalidate();
      setDeleting(null);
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
        <EmptyState title="No reminders">Something you need to do about this person — with a due date and a done state.</EmptyState>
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
                  </div>
                </div>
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
