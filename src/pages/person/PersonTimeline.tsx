import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Coffee, Mail, MessageSquare, Pencil, Phone, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { INTERACTION_LABELS } from '../../../shared/logic';
import { formatDate, todayISO } from '../../format';
import type { InteractionType, PersonDetail } from '../../../shared/types';

const ICONS: Record<string, any> = { call: Phone, message: MessageSquare, email: Mail, meetup: Coffee, other: RefreshCw };

export default function PersonTimeline({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['person', person.id] });
    qc.invalidateQueries({ queryKey: ['people'] });
    qc.invalidateQueries({ queryKey: ['today'] });
    qc.invalidateQueries({ queryKey: ['timeline'] });
  };

  const [type, setType] = useState<InteractionType>('call');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [editType, setEditType] = useState<InteractionType>('call');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editKind, setEditKind] = useState<'interaction' | 'news'>('interaction');
  const [editText, setEditText] = useState('');

  const log = useMutation({
    mutationFn: (body: { type: InteractionType; date: string; notes: string }) =>
      api.post('/api/people/' + person.id + '/interactions', body),
    onSuccess: () => {
      invalidate();
      setNotes('');
      setDate(todayISO());
      toast('Interaction logged');
    },
  });
  const updateItem = useMutation({
    mutationFn: (body: any) =>
      editKind === 'interaction'
        ? api.put('/api/interactions/' + editing.id, { type: editType, date: editDate, notes: editNotes })
        : api.put('/api/news/' + editing.id, { text: editText, date: editDate }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast(editKind === 'interaction' ? 'Interaction updated' : 'News updated');
    },
  });
  const deleteInteraction = useMutation({
    mutationFn: (id: string) => api.del('/api/interactions/' + id),
    onSuccess: (_d, id) => {
      invalidate();
      const item = person.interactions.find((i) => i.id === id);
      toast('Interaction removed', {
        duration: 8000,
        action: item
          ? {
              label: 'Undo',
              onClick: () =>
                api
                  .post('/api/people/' + person.id + '/interactions', { type: item.type, date: item.date, notes: item.notes })
                  .then(() => invalidate()),
            }
          : undefined,
      });
    },
  });
  const deleteNews = useMutation({
    mutationFn: (id: string) => api.del('/api/news/' + id),
    onSuccess: (_d, id) => {
      invalidate();
      const item = person.news.find((n) => n.id === id);
      toast('News removed', {
        duration: 8000,
        action: item
          ? { label: 'Undo', onClick: () => api.post('/api/people/' + person.id + '/news', { text: item.text, date: item.date }).then(() => invalidate()) }
          : undefined,
      });
    },
  });

  const items = [
    ...person.interactions.map((i) => ({ ...i, kind: 'interaction' as const })),
    ...person.news.map((n) => ({ ...n, kind: 'news' as const, type: 'news' as const, date: n.date })),
    ...person.reminders
      .filter((r) => r.done)
      .map((r) => ({ ...r, kind: 'reminder' as const, type: 'reminder' as const, date: r.dueDate, notes: null as string | null })),
  ].sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));

  const openEdit = (item: any) => {
    setEditing(item);
    if (item.kind === 'interaction') {
      setEditKind('interaction');
      setEditType(item.type);
      setEditDate(item.date);
      setEditNotes(item.notes ?? '');
    } else {
      setEditKind('news');
      setEditDate(item.date);
      setEditText(item.text ?? '');
    }
  };

  return (
    <div className="person-timeline">
      <section className="panel">
        <h2 className="panel-title-text">Log an interaction</h2>
        <div className="log-form">
          <div className="form-row">
            <label className="field">
              <span>Type</span>
              <select value={type} onChange={(e) => setType(e.target.value as InteractionType)}>
                {Object.entries(INTERACTION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Notes</span>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you talk about?" />
          </label>
          <button className="btn btn-primary" disabled={log.isPending} onClick={() => log.mutate({ type, date, notes: notes.trim() || '' })}>
            <Plus size={15} /> Log interaction
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title-text">
          Everything logged <span className="muted small">({items.length})</span>
        </h2>
        {items.length === 0 ? (
          <EmptyState title="Nothing logged yet">Interactions and news will appear here, newest first.</EmptyState>
        ) : (
          <ul className="person-timeline-list">
            {items.map((item) => {
              const Icon = ICONS[item.type] ?? RefreshCw;
              const isInteraction = item.kind === 'interaction';
              return (
                <li key={item.kind + item.id} className="person-timeline-item">
                  <div className="timeline-icon">
                    <Icon size={15} />
                  </div>
                  <div className="timeline-body">
                    <div className="timeline-head">
                      <strong>
                        {isInteraction ? (INTERACTION_LABELS[item.type] ?? item.type) : item.kind === 'news' ? 'News' : 'Reminder completed'}
                      </strong>
                      <span className="muted small"> · {formatDate(item.date)}</span>
                      {isInteraction && item.notes && <span className="timeline-text">{item.notes}</span>}
                      {item.kind === 'news' && <span className="timeline-text">{item.text}</span>}
                    </div>
                  </div>
                  {isInteraction || item.kind === 'news' ? (
                    <div className="cell-actions">
                      <button className="icon-button" onClick={() => openEdit(item)} title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button
                        className="icon-button danger"
                        onClick={() => (isInteraction ? deleteInteraction.mutate(item.id) : deleteNews.mutate(item.id))}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editKind === 'interaction' ? 'Edit interaction' : 'Edit news'}>
        <div className="log-form">
          {editKind === 'interaction' ? (
            <>
              <label className="field">
                <span>Type</span>
                <select value={editType} onChange={(e) => setEditType(e.target.value as InteractionType)}>
                  {Object.entries(INTERACTION_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Date</span>
                <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
              </label>
              <label className="field">
                <span>Notes</span>
                <textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
              </label>
            </>
          ) : (
            <>
              <label className="field">
                <span>News</span>
                <textarea rows={3} value={editText} onChange={(e) => setEditText(e.target.value)} />
              </label>
              <label className="field">
                <span>Date</span>
                <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
              </label>
            </>
          )}
          <div className="modal-actions">
            <button className="btn" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={updateItem.isPending} onClick={() => updateItem.mutate({})}>
              Save changes
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
