import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarClock, MapPin, Pencil, Trash2 } from 'lucide-react';
import { api, usePerson } from '../api';
import Avatar from '../components/Avatar';
import CircleBadge from '../components/CircleBadge';
import { ConfirmDialog } from '../components/Modal';
import PersonForm, { emptyForm, formFromPerson } from '../components/PersonForm';
import StatusPill from '../components/StatusPill';
import TagList from '../components/TagList';
import { useToast } from '../components/Toast';
import { IMPORTANT_DATE_LABELS, INTERACTION_LABELS, nextOccurrence } from '../../shared/logic';
import { daysBetween, lastContactedText, todayISO } from '../format';
import PersonOverview from './person/PersonOverview';
import PersonTimeline from './person/PersonTimeline';
import PersonDates from './person/PersonDates';
import PersonGifts from './person/PersonGifts';
import PersonConnections from './person/PersonConnections';
import PersonReminders from './person/PersonReminders';
import type { InteractionType } from '../../shared/types';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'dates', label: 'Dates' },
  { key: 'gifts', label: 'Gifts' },
  { key: 'connections', label: 'Connections' },
  { key: 'reminders', label: 'Reminders' },
] as const;

type Tab = (typeof TABS)[number]['key'];

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: person, isLoading } = usePerson(id);
  const [tab, setTab] = useState<Tab>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const invalidatePerson = () => {
    qc.invalidateQueries({ queryKey: ['person', id] });
    qc.invalidateQueries({ queryKey: ['people'] });
    qc.invalidateQueries({ queryKey: ['today'] });
    qc.invalidateQueries({ queryKey: ['timeline'] });
    qc.invalidateQueries({ queryKey: ['calendar'] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.put('/api/people/' + id, payload),
    onSuccess: () => {
      invalidatePerson();
      setEditOpen(false);
      toast('Changes saved');
    },
    onError: (e) => setFormError((e as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.del<{ ok: boolean; trashId: string | null }>('/api/people/' + id),
    onSuccess: (res) => {
      qc.invalidateQueries();
      navigate('/people');
      const trashId = res?.trashId;
      toast(person?.name + ' deleted', {
        duration: 9000,
        action: trashId
          ? {
              label: 'Undo',
              onClick: () => {
                api.post('/api/trash/' + trashId + '/restore').then(() => {
                  qc.invalidateQueries();
                  toast(person?.name + ' restored');
                });
              },
            }
          : undefined,
      });
    },
  });

  const snoozeMutation = useMutation({
    mutationFn: (until: string) => api.put('/api/people/' + id, { snoozeUntil: until }),
    onSuccess: () => {
      invalidatePerson();
      setSnoozeOpen(false);
      toast('Snoozed until the given date', { type: 'info' });
    },
  });

  const clearSnooze = () =>
    api
      .put('/api/people/' + id!, { snoozeUntil: null })
      .then(() => invalidatePerson());

  // Birthday countdown chip: the soonest birthday occurrence within ~90 days.
  const countdown = (() => {
    if (!person) return null;
    const bdays = person.importantDates
      .filter((d) => d.type === 'birthday')
      .map((d) => ({ ...d, occ: nextOccurrence(d.month, d.day, d.year) }));
    if (bdays.length === 0) return null;
    bdays.sort((a, b) => (a.occ.date < b.occ.date ? -1 : 1));
    const first = bdays[0];
    const inDays = daysBetween(todayISO(), first.occ.date);
    if (inDays > 90) return null;
    return { ...first, inDays };
  })();

  if (isLoading) return <div className="page-loading">Loading…</div>;
  if (!person) {
    return (
      <div className="page-loading">
        <p>This person doesn't exist (or was deleted).</p>
        <Link to="/people" className="btn btn-primary">
          Back to people
        </Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="person-header">
        <Avatar name={person.name} photoUrl={person.photoUrl} size={84} />
        <div className="person-head-info">
          <div className="person-name-row">
            <h1>{person.name}</h1>
            <StatusPill status={person.checkinStatus} />
            <CircleBadge circle={person.circle} />
            {countdown && (
              <span className="countdown-chip" title={IMPORTANT_DATE_LABELS.birthday + ' on ' + countdown.occ.date}>
                <CalendarClock size={13} />
                {countdown.inDays === 0
                  ? 'Birthday today'
                  : countdown.inDays === 1
                    ? 'Birthday tomorrow'
                    : 'Birthday in ' + countdown.inDays + ' days'}
                {countdown.occ.isMilestone ? ' — milestone!' : ''}
              </span>
            )}
          </div>
          <div className="person-sub">
            {[person.jobTitle && person.jobTitle + (person.company ? ' at ' + person.company : ''), person.city].filter(Boolean).join(' · ') ||
              'No details yet'}
          </div>
          <div className="person-meta muted small">
            <span>{lastContactedText(person.lastContacted)}</span>
            {person.timezone && (
              <span>
                {' '}
                · <MapPin size={12} /> {person.timezone}
              </span>
            )}
            {person.tags.length > 0 && (
              <span className="person-tags-inline">
                {' '}
                · <TagList tags={person.tags} />
              </span>
            )}
          </div>
        </div>
        <div className="person-actions">
          <button className="btn btn-primary" onClick={() => setLogOpen(true)}>
            Log interaction
          </button>
          <button className="btn" onClick={() => setSnoozeOpen(true)}>
            <Bell size={15} /> Snooze
          </button>
          <button className="btn" onClick={() => setEditOpen(true)}>
            <Pencil size={15} /> Edit
          </button>
          <button className="btn btn-danger-outline" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {person.snoozeUntil && (
        <div className="snooze-banner">
          <Bell size={14} />
          <span>
            Snoozed until {person.snoozeUntil} — no check-in nudges until then.{' '}
            <button className="text-link" onClick={() => clearSnooze()}>
              Wake up now
            </button>
          </span>
        </div>
      )}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={'tab' + (tab === t.key ? ' tab-active' : '')} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="tab-content">
        {tab === 'overview' && <PersonOverview person={person} />}
        {tab === 'timeline' && <PersonTimeline person={person} />}
        {tab === 'dates' && <PersonDates person={person} />}
        {tab === 'gifts' && <PersonGifts person={person} />}
        {tab === 'connections' && <PersonConnections person={person} />}
        {tab === 'reminders' && <PersonReminders person={person} />}
      </div>

      <LogInteractionModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        personId={person.id}
        onSaved={() => {
          invalidatePerson();
          setLogOpen(false);
        }}
      />

      <SnoozeModal
        open={snoozeOpen}
        onClose={() => setSnoozeOpen(false)}
        current={person.snoozeUntil}
        onSave={(d) => snoozeMutation.mutate(d)}
        busy={snoozeMutation.isPending}
      />

      <PersonForm
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initial={formFromPerson(person)}
        title="Edit person"
        submitLabel="Save changes"
        busy={updateMutation.isPending}
        error={formError}
        onSubmit={(payload) => updateMutation.mutate(payload)}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete person"
        message={
          'Delete ' + person.name + '? Their interactions, dates, facts, news, reminders, gifts and connections will be removed too. This cannot be undone.'
        }
        confirmLabel="Delete"
      />
    </div>
  );
}

function LogInteractionModal({
  open,
  onClose,
  personId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  personId: string;
  onSaved: () => void;
}) {
  const [type, setType] = useState<InteractionType>('call');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [followUp, setFollowUp] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (body: { type: InteractionType; date: string; notes: string; followUp: boolean; followUpDate: string }) =>
      api
        .post('/api/people/' + personId + '/interactions', {
          type: body.type,
          date: body.date,
          notes: body.notes,
        })
        .then((interaction) => {
          if (body.followUp) {
            const text = 'Follow up — ' + (body.notes.trim() || (INTERACTION_LABELS[body.type] ?? 'interaction'));
            return api.post('/api/people/' + personId + '/reminders', { text, dueDate: body.followUpDate });
          }
          return interaction;
        }),
    onSuccess: () => {
      onSaved();
      setNotes('');
      setType('call');
      setDate(todayISO());
      setFollowUp(false);
    },
    onError: (e) => setError((e as Error).message),
  });

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={() => mutation.mutate({ type, date, notes, followUp: followUp, followUpDate })}
      title="Log an interaction"
      message=""
      confirmLabel="Save interaction"
      danger={false}
    >
      <div className="log-form">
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
        <label className="field">
          <span>Notes</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you talk about?" />
        </label>
        <label className="check-field">
          <input type="checkbox" checked={followUp} onChange={(e) => setFollowUp(e.target.checked)} />
          <span>Add a follow-up reminder</span>
        </label>
        {followUp && (
          <label className="field">
            <span>Follow up by</span>
            <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
          </label>
        )}
        {error && <p className="field-error">{error}</p>}
      </div>
    </ConfirmDialog>
  );
}

function SnoozeModal({
  open,
  onClose,
  current,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  current: string | null;
  onSave: (d: string) => void;
  busy: boolean;
}) {
  const [date, setDate] = useState(current ?? '');
  return (
    <ConfirmDialog open={open} onClose={onClose} onConfirm={() => date && onSave(date)} title="Snooze check-ins" message="" confirmLabel="Snooze" danger={false}>
      <div className="log-form">
        <label className="field">
          <span>Snooze until</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <p className="muted small">They stay in your Rolodex, but stop nudging you on Today until this date passes.</p>
      </div>
    </ConfirmDialog>
  );
}
