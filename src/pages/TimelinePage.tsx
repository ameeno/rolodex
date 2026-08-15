import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Coffee, Gift, Mail, MessageSquare, Phone, RefreshCw, ScrollText } from 'lucide-react';
import { usePeople, useTimeline } from '../api';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import { formatDate } from '../format';
import type { TimelineItem } from '../../shared/types';

const TYPE_OPTIONS = [
  { value: '', label: 'All activity' },
  { value: 'call', label: 'Calls' },
  { value: 'message', label: 'Messages' },
  { value: 'email', label: 'Emails' },
  { value: 'meetup', label: 'Meet-ups' },
  { value: 'other', label: 'Other interactions' },
  { value: 'news', label: 'News' },
  { value: 'reminder', label: 'Completed reminders' },
];

const ICONS: Record<string, any> = {
  call: Phone,
  message: MessageSquare,
  email: Mail,
  meetup: Coffee,
  other: RefreshCw,
  news: Gift,
  reminder: Check,
};

const TYPE_LABELS: Record<string, string> = {
  call: 'Call',
  message: 'Message',
  email: 'Email',
  meetup: 'Met up',
  other: 'Other',
  news: 'News',
  reminder: 'Reminder completed',
};

export default function TimelinePage() {
  const [personId, setPersonId] = useState('');
  const [kind, setKind] = useState('');
  const { data: people } = usePeople();
  const { data: items, isLoading } = useTimeline(personId || undefined, kind || undefined);

  return (
    <div className="page">
      <header className="page-header">
        <h1>Timeline</h1>
        <p className="muted">Everything that's happened, across everyone, newest first.</p>
      </header>

      <div className="toolbar">
        <select value={personId} onChange={(e) => setPersonId(e.target.value)} className="toolbar-select" aria-label="Filter by person">
          <option value="">Everyone</option>
          {(people ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="toolbar-select" aria-label="Filter by type">
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {(personId || kind) && (
          <button
            className="text-link"
            onClick={() => {
              setPersonId('');
              setKind('');
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="page-loading">Loading timeline…</div>
      ) : !items || items.length === 0 ? (
        <div className="panel">
          <EmptyState icon={<ScrollText size={22} />} title="Nothing here yet">
            Interactions, news and completed reminders across everyone you know will appear here.
          </EmptyState>
        </div>
      ) : (
        <div className="panel timeline-panel">
          <ul className="timeline-list">
            {items.map((a) => {
              const Icon = ICONS[a.type] ?? RefreshCw;
              return (
                <li key={a.kind + a.id} className="timeline-item">
                  <div className={'timeline-icon timeline-icon-' + a.kind}>
                    <Icon size={15} />
                  </div>
                  <Avatar name={a.personName} photoUrl={a.personPhotoUrl} size={36} />
                  <div className="timeline-body">
                    <div className="timeline-head">
                      <Link to={'/people/' + a.personId} className="feed-name">
                        {a.personName}
                      </Link>
                      <span className="muted small">{TYPE_LABELS[a.type] ?? a.type}</span>
                      <span className="muted small timeline-date">{formatDate(a.date)}</span>
                    </div>
                    {a.text && <div className="timeline-text">{a.text}</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
