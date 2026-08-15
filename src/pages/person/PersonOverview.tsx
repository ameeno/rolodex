import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Lightbulb, Newspaper, Plus, X } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import { IMPORTANT_DATE_LABELS, nextOccurrence } from '../../../shared/logic';
import { formatAgeText, formatDate, formatDateShort, relativeDate } from '../../format';
import type { PersonDetail } from '../../../shared/types';

function InlineAdd({ placeholder, onSubmit, busy }: { placeholder: string; onSubmit: (v: string) => void; busy?: boolean }) {
  const [value, setValue] = useState('');
  const submit = () => {
    const v = value.trim();
    if (!v) return;
    onSubmit(v);
    setValue('');
  };
  return (
    <div className="inline-add">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
      />
      <button className="btn btn-small btn-primary" onClick={submit} disabled={busy || !value.trim()}>
        <Plus size={14} /> Add
      </button>
    </div>
  );
}

export default function PersonOverview({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['person', person.id] });

  const addFact = useMutation({
    mutationFn: (text: string) => api.post('/api/people/' + person.id + '/facts', { text }),
    onSuccess: invalidate,
  });
  const deleteFact = useMutation({
    mutationFn: (id: string) => api.del('/api/facts/' + id),
    onSuccess: invalidate,
  });
  const addNews = useMutation({
    mutationFn: (text: string) => api.post('/api/people/' + person.id + '/news', { text, date: new Date().toISOString().slice(0, 10) }),
    onSuccess: invalidate,
  });
  const deleteNews = useMutation({
    mutationFn: (id: string) => api.del('/api/news/' + id),
    onSuccess: invalidate,
  });

  const upcoming = person.importantDates
    .map((d) => ({ d, occ: nextOccurrence(d.month, d.day, d.year) }))
    .sort((a, b) => (a.occ.date < b.occ.date ? -1 : 1))
    .slice(0, 3);

  const details: { label: string; value: string }[] = [
    { label: 'Email', value: person.email ?? '' },
    { label: 'Phone', value: person.phone ?? '' },
    { label: 'Job title', value: person.jobTitle ?? '' },
    { label: 'Company', value: person.company ?? '' },
    { label: 'City', value: person.city ?? '' },
    { label: 'Time zone', value: person.timezone ?? '' },
    { label: 'Where you met', value: person.metWhere ?? '' },
    { label: 'When you met', value: person.metWhen ?? '' },
  ];

  return (
    <div className="overview-grid">
      <section className="panel">
        <h2 className="panel-title-text">About</h2>
        <dl className="detail-grid">
          {details.map((d) =>
            d.value ? (
              <div key={d.label} className="detail-item">
                <dt>{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {details.every((d) => !d.value) && <p className="muted small">No details recorded yet.</p>}
        {person.notes && (
          <div className="notes-block">
            <h3 className="muted small">Notes</h3>
            <p>{person.notes}</p>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Lightbulb size={17} />
            <h2>Facts to remember</h2>
          </div>
        </div>
        {person.facts.length === 0 ? (
          <EmptyState title="No facts yet">Small, durable things — allergic to shellfish, supports Arsenal…</EmptyState>
        ) : (
          <ul className="fact-list">
            {person.facts.map((f) => (
              <li key={f.id} className="fact-item">
                <span>{f.text}</span>
                <button className="icon-button" onClick={() => deleteFact.mutate(f.id)} title="Remove fact">
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <InlineAdd placeholder="Add a fact worth remembering…" onSubmit={(v) => addFact.mutate(v)} busy={addFact.isPending} />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Newspaper size={17} />
            <h2>Latest news</h2>
          </div>
        </div>
        {person.news.length === 0 ? (
          <EmptyState title="No news yet">Record what's going on with them — started a job, moved, new baby.</EmptyState>
        ) : (
          <ul className="news-list">
            {person.news.slice(0, 5).map((n) => (
              <li key={n.id} className="news-item">
                <div>
                  <span className="news-text">{n.text}</span>
                  <span className="muted small"> · {relativeDate(n.date)}</span>
                </div>
                <button className="icon-button" onClick={() => deleteNews.mutate(n.id)} title="Remove news">
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <InlineAdd placeholder="What's new with them?" onSubmit={(v) => addNews.mutate(v)} busy={addNews.isPending} />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <CalendarClock size={17} />
            <h2>Upcoming dates</h2>
          </div>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState title="No dates recorded">
            Add birthdays and anniversaries on the Dates tab — they show up here and on Today.
          </EmptyState>
        ) : (
          <ul className="upcoming-chips">
            {upcoming.map(({ d, occ }) => (
              <li key={d.id} className="upcoming-chip">
                <strong>{IMPORTANT_DATE_LABELS[d.type] ?? d.label ?? d.type}</strong>
                <span>{formatDateShort(occ.date)}</span>
                {formatAgeText(occ.age, occ.isMilestone) && <span className="muted small">{formatAgeText(occ.age, occ.isMilestone)}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
