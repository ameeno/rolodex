import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  CalendarClock,
  Check,
  Coffee,
  Gift,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Users,
  UserPlus,
} from 'lucide-react';
import { api, useToday } from '../api';
import Avatar from '../components/Avatar';
import CircleBadge from '../components/CircleBadge';
import EmptyState from '../components/EmptyState';
import StatusPill from '../components/StatusPill';
import { useToast } from '../components/Toast';
import { CIRCLE_LABELS } from '../../shared/logic';
import { daysBetween, formatAgeText, relativeDate, todayISO } from '../format';
import type { InteractionType } from '../../shared/types';

const INTERACTION_TYPES: { value: InteractionType; label: string; icon: any }[] = [
  { value: 'call', label: 'Call', icon: Phone },
  { value: 'message', label: 'Message', icon: MessageSquare },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'meetup', label: 'Met up', icon: Coffee },
  { value: 'other', label: 'Other', icon: RefreshCw },
];

function InteractionIcon({ type }: { type: string }) {
  const found = INTERACTION_TYPES.find((t) => t.value === type);
  const Icon = found?.icon ?? RefreshCw;
  return <Icon size={16} />;
}

function QuickLog({ personId, name, onDone }: { personId: string; name: string; onDone: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<InteractionType>('call');
  const [notes, setNotes] = useState('');
  const mutation = useMutation({
    mutationFn: (body: { type: InteractionType; date: string; notes: string }) =>
      api.post('/api/people/' + personId + '/interactions', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['people'] });
      qc.invalidateQueries({ queryKey: ['person'] });
      qc.invalidateQueries({ queryKey: ['timeline'] });
      toast('Interaction logged with ' + name);
      onDone();
    },
  });

  if (!open) {
    return (
      <button className="btn btn-small" onClick={() => setOpen(true)}>
        Log interaction
      </button>
    );
  }
  return (
    <div className="quick-log">
      <div className="quick-log-row">
        <select value={type} onChange={(e) => setType(e.target.value as InteractionType)}>
          {INTERACTION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder={'What happened with ' + name + '?'}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <button
          className="btn btn-primary btn-small"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ type, date: todayISO(), notes })}
        >
          {mutation.isPending ? 'Saving…' : 'Save'}
        </button>
        <button className="btn btn-small" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function TodayPage() {
  const { data, isLoading, isError, refetch } = useToday();

  const activityIcons: Record<string, any> = {
    call: Phone,
    message: MessageSquare,
    email: Mail,
    meetup: Coffee,
    other: RefreshCw,
    news: Gift,
    reminder: Check,
  };

  const circleChart = useMemo(() => {
    return (data?.charts.peoplePerCircle ?? []).map((c) => ({
      name: CIRCLE_LABELS[c.circle as keyof typeof CIRCLE_LABELS] ?? c.circle,
      People: c.total,
      Overdue: c.overdue,
    }));
  }, [data]);

  const monthChart = useMemo(
    () => (data?.charts.interactionsPerMonth ?? []).map((m) => ({ month: m.month, Interactions: m.count })),
    [data],
  );

  if (isLoading) return <div className="page-loading">Loading your day…</div>;
  if (isError || !data) {
    return (
      <div className="page-loading">
        <p>Couldn't load today's view.</p>
        <button className="btn btn-primary" onClick={() => refetch()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="page today-page">
      <header className="page-header">
        <div>
          <h1>Today</h1>
          <p className="muted">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} — the people
            who need you right now.
          </p>
        </div>
      </header>

      {/* Who to contact — the most prominent thing on the page */}
      <section className="who-card">
        <div className="who-header">
          <div className="who-title">
            <Users size={20} />
            <h2>Who to contact</h2>
          </div>
          {data.whoToContact.length > 0 && (
            <span className="who-count">
              {data.whoToContact.length} {data.whoToContact.length === 1 ? 'person' : 'people'}
            </span>
          )}
        </div>
        {data.whoToContact.length === 0 ? (
          <EmptyState icon={<Check size={22} />} title="You're all caught up">
            No one is due or overdue right now. Log an interaction and the list updates instantly.
          </EmptyState>
        ) : (
          <ul className="who-list">
            {data.whoToContact.map((p) => (
              <li key={p.id} className="who-row">
                <Link to={'/people/' + p.id} className="who-person">
                  <Avatar name={p.name} photoUrl={p.photoUrl} size={44} />
                  <div className="who-person-info">
                    <div className="who-name">
                      {p.name} <StatusPill status={p.checkinStatus} />
                    </div>
                    <div className="muted small">
                      {p.checkinStatus === 'overdue'
                        ? 'Overdue — last contact ' + relativeDate(p.lastContacted)
                        : 'Due soon — last contact ' + relativeDate(p.lastContacted)}
                    </div>
                  </div>
                </Link>
                <div className="who-meta">
                  <CircleBadge circle={p.circle} />
                  <QuickLog personId={p.id} name={p.name.split(' ')[0]} onDone={() => undefined} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Upcoming dates + reminders */}
      <div className="today-grid">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <CalendarClock size={18} />
              <h2>Upcoming dates</h2>
            </div>
            <Link to="/calendar" className="text-link">
              Calendar →
            </Link>
          </div>
          {data.upcomingDates.length === 0 ? (
            <EmptyState title="No upcoming dates">Nothing in the next 30 days — enjoy the quiet.</EmptyState>
          ) : (
            <ul className="date-list">
              {data.upcomingDates.slice(0, 6).map((u) => (
                <li key={u.dateId}>
                  <Link to={'/people/' + u.person.id} className="date-row">
                    <Avatar name={u.person.name} photoUrl={u.person.photoUrl} size={34} />
                    <div className="date-info">
                      <div className="date-title">
                        {u.person.name}'s {u.dateType === 'birthday' ? 'birthday' : u.label ?? u.dateType.replace('_', ' ')}
                      </div>
                      <div className="muted small">
                        {u.inDays === 0 ? 'Today' : u.inDays === 1 ? 'Tomorrow' : 'In ' + u.inDays + ' days'}
                        {formatAgeText(u.occurrence.age, u.occurrence.isMilestone) ? ' · ' + formatAgeText(u.occurrence.age, u.occurrence.isMilestone) : ''}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <Bell size={18} />
              <h2>Reminders</h2>
            </div>
          </div>
          {data.dueReminders.length === 0 ? (
            <EmptyState title="No reminders due">No reminders are due or overdue right now.</EmptyState>
          ) : (
            <ul className="reminder-list">
              {data.dueReminders.map((r) => (
                <li key={r.id}>
                  <div className="reminder-row">
                    <Avatar name={r.person?.name ?? '?'} photoUrl={r.person?.photoUrl} size={34} />
                    <div className="reminder-info">
                      <div className="date-title">{r.text}</div>
                      <div className="muted small">
                        {r.person?.name} ·{' '}
                        {daysBetween(r.dueDate, todayISO()) < 0
                          ? 'Overdue by ' + -daysBetween(r.dueDate, todayISO()) + 'd'
                          : daysBetween(r.dueDate, todayISO()) === 0
                            ? 'Due today'
                            : 'Due in ' + daysBetween(r.dueDate, todayISO()) + 'd'}
                      </div>
                    </div>
                    {r.person && (
                      <Link to={'/people/' + r.person.id} className="text-link small">
                        View
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Charts */}
      <div className="today-grid">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <RefreshCw size={18} />
              <h2>Interactions per month</h2>
            </div>
          </div>
          {monthChart.every((m) => m.Interactions === 0) ? (
            <EmptyState title="No interactions logged">Log your first interaction and it shows up here.</EmptyState>
          ) : (
            <div className="chart">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgba(32,157,215,0.06)' }} />
                  <Bar dataKey="Interactions" fill="#209dd7" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <Users size={18} />
              <h2>People per circle</h2>
            </div>
          </div>
          {circleChart.every((c) => c.People === 0) ? (
            <EmptyState title="No people yet">Add people and they'll be grouped by circle here.</EmptyState>
          ) : (
            <div className="chart">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={circleChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgba(32,157,215,0.06)' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="People" fill="#ecad0a" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="Overdue" fill="#753991" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Activity feed */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <UserPlus size={18} />
            <h2>Recent activity</h2>
          </div>
          <Link to="/timeline" className="text-link">
            Full timeline →
          </Link>
        </div>
        {data.activity.length === 0 ? (
          <EmptyState title="Nothing yet">Everything you log — calls, news, completed reminders — appears here.</EmptyState>
        ) : (
          <ul className="feed">
            {data.activity.map((a) => {
              const Icon = activityIcons[a.type] ?? RefreshCw;
              return (
                <li key={a.kind + a.id} className="feed-item">
                  <div className="feed-icon">
                    <Icon size={15} />
                  </div>
                  <Avatar name={a.personName} photoUrl={a.personPhotoUrl} size={34} />
                  <div className="feed-body">
                    <div>
                      <Link to={'/people/' + a.personId} className="feed-name">
                        {a.personName}
                      </Link>{' '}
                      <span className="muted">
                        {a.kind === 'interaction'
                          ? (INTERACTION_TYPES.find((t) => t.value === a.type)?.label ?? a.type) + ' · '
                          : a.kind === 'reminder'
                            ? 'completed a reminder · '
                            : 'shared news · '}
                        {relativeDate(a.date)}
                      </span>
                    </div>
                    {a.text && <div className="feed-text">{a.text}</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
