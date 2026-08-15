import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Coffee, Mail, MessageSquare, Phone, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import { INTERACTION_LABELS, nextOccurrence } from '../../../shared/logic';
import { formatDate, relativeDate, todayISO } from '../../format';
import type { InteractionType, PersonDetail } from '../../../shared/types';

const ICONS: Record<string, any> = { call: Phone, message: MessageSquare, email: Mail, meetup: Coffee, other: RefreshCw };

export default function PersonTimeline({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['person', person.id] });
    qc.invalidateQueries({ queryKey: ['people'] });
    qc.invalidateQueries({ queryKey: ['today'] });
    qc.invalidateQueries({ queryKey: ['timeline'] });
  };

  const [type, setType] = useState<InteractionType>('call');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');

  const log = useMutation({
    mutationFn: (body: { type: InteractionType; date: string; notes: string }) =>
      api.post('/api/people/' + person.id + '/interactions', body),
    onSuccess: () => {
      invalidate();
      setNotes('');
      setDate(todayISO());
    },
  });
  const deleteInteraction = useMutation({
    mutationFn: (id: string) => api.del('/api/interactions/' + id),
    onSuccess: invalidate,
  });

  const items = [
    ...person.interactions.map((i) => ({ ...i, kind: 'interaction' as const })),
    ...person.news.map((n) => ({ ...n, kind: 'news' as const, type: 'news' as const, date: n.date })),
    ...person.reminders.filter((r) => r.done).map((r) => ({ ...r, kind: 'reminder' as const, type: 'reminder' as const, date: r.dueDate, notes: null as string | null })),
  ].sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));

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
          <button
            className="btn btn-primary"
            disabled={log.isPending}
            onClick={() => log.mutate({ type, date, notes: notes.trim() || '' })}
          >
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
                  {isInteraction && (
                    <button className="icon-button" onClick={() => deleteInteraction.mutate(item.id)} title="Delete">
                      <Trash2 size={14} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
