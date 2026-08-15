import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PhoneCall, Check, Cake, Bell } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { TodayData } from '../../shared/types'
import { get, patch } from '../api'
import Avatar from '../components/Avatar'
import StatusBadge from '../components/StatusBadge'
import EmptyState from '../components/EmptyState'
import { InteractionModal } from '../components/EntityModals'
import { useToast } from '../components/Toast'
import { fullName, daysAgoLabel, relativeDue, formatShortDate } from '../lib/format'
import { CIRCLE_LABELS } from '../../shared/constants'

export default function TodayPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [data, setData] = useState<TodayData | null>(null)
  const [loggingFor, setLoggingFor] = useState<number | null>(null)

  const load = async () => {
    try {
      setData(await get<TodayData>('/api/today'))
    } catch {
      toast('Could not load today', 'error')
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!data) return <h1 className="page-title">Today</h1>

  const loggingPerson = loggingFor != null ? data.who_to_contact.find((w) => w.person.id === loggingFor)?.person : null

  const monthLabel = (key: string) => {
    const [y, m] = key.split('-')
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-US', { month: 'short' })
  }

  const chartData = data.interactions_per_month.map((m) => ({ name: monthLabel(m.month), interactions: m.count }))
  const circleData = data.circle_overdue.map((c) => ({
    name: CIRCLE_LABELS[c.circle],
    total: c.total,
    overdue: c.overdue,
  }))

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Today</h1>
          <div className="page-sub">What needs your attention</div>
        </div>
      </div>

      {/* Who to contact — the most prominent thing on the page */}
      <div className="panel hero-panel mb-3" style={{ borderColor: 'var(--gray-300)' }}>
        <div className="panel-head" style={{ padding: '16px 20px' }}>
          <div className="panel-title" style={{ fontSize: 17 }}>
            Who to contact
            <span className="count">{data.who_to_contact.length}</span>
          </div>
        </div>
        <div className="panel-body pad-0">
          {data.who_to_contact.length === 0 ? (
            <EmptyState title="You're all caught up" hint="No one is due or overdue a check-in right now. Nice." />
          ) : (
            <div className="who-list">
              {data.who_to_contact.map((w) => (
                <div key={w.person.id} className="who-item">
                  <div className="who-main" onClick={() => navigate(`/people/${w.person.id}`)}>
                    <Avatar first={w.person.first_name} last={w.person.last_name} photo={w.person.photo} size="md" />
                    <div className="grow">
                      <div className="w-name">{fullName(w.person.first_name, w.person.last_name)}</div>
                      <div className="w-sub">
                        {w.person.circle} · last contact {daysAgoLabel(w.person.last_contacted)}
                      </div>
                    </div>
                    <StatusBadge status={w.person.status} />
                    <span className="w-due">
                      {w.days_overdue > 0 ? `${w.days_overdue}d overdue` : 'due soon'}
                    </span>
                  </div>
                  <button className="btn btn-amber btn-sm" onClick={() => setLoggingFor(w.person.id)}>
                    <PhoneCall size={14} /> Log interaction
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
        <div className="panel" style={{ gridColumn: 'span 2' }}>
          <div className="panel-head">
            <div className="panel-title">
              <Cake size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
              Coming up
              <span className="count">{data.upcoming_dates.length}</span>
            </div>
          </div>
          <div className="panel-body pad-0">
            {data.upcoming_dates.length === 0 ? (
              <EmptyState title="Nothing in the next 30 days" hint="No birthdays or important dates coming up." />
            ) : (
              <div className="date-list" style={{ padding: '4px 18px' }}>
                {data.upcoming_dates.slice(0, 8).map(({ person, date }) => (
                  <div key={`${person.id}-${date.label}`} className="list-item" style={{ cursor: 'pointer' }} onClick={() => navigate(`/people/${person.id}`)}>
                    <Avatar first={person.first_name} last={person.last_name} photo={person.photo} size="xs" />
                    <div className="grow">
                      <div className="text-sm">
                        <b>{fullName(person.first_name, person.last_name)}</b> · {date.label}
                        {date.age != null && <span className="text-muted"> (turns {date.age})</span>}
                        {date.milestone && <span style={{ color: 'var(--purple)', fontWeight: 700 }}> · milestone</span>}
                      </div>
                    </div>
                    <span className="reminder-due nowrap" style={{ color: 'var(--gray-500)' }}>
                      {date.days === 0 ? 'today' : `in ${date.days}d`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="panel" style={{ gridColumn: 'span 2' }}>
          <div className="panel-head">
            <div className="panel-title">
              <Bell size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
              Reminders due
              <span className="count">{data.reminders.length}</span>
            </div>
          </div>
          <div className="panel-body pad-0">
            {data.reminders.length === 0 ? (
              <EmptyState title="No reminders due" hint="Nothing overdue or due today." />
            ) : (
              <div className="reminder-list" style={{ padding: '4px 18px' }}>
                {data.reminders.slice(0, 8).map((r) => (
                  <div key={r.id} className="list-item">
                    <button
                      className="reminder-check"
                      aria-label={r.done ? `Mark "${r.content}" not done` : `Mark "${r.content}" done`}
                      onClick={async () => {
                        await patch(`/api/reminders/${r.id}`, { done: true })
                        toast('Reminder complete')
                        load()
                      }}
                    >
                      <Check size={12} />
                    </button>
                    <div className="grow">
                      <div className="text-sm">{r.content}</div>
                      <div className="sub" style={{ cursor: 'pointer' }} onClick={() => navigate(`/people/${r.person_id}`)}>
                        {r.person_name}
                      </div>
                    </div>
                    <span className={`reminder-due${r.due_date < new Date().toISOString().slice(0, 10) ? ' overdue' : ''}`}>
                      {relativeDue(r.due_date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="panel" style={{ gridColumn: 'span 2' }}>
          <div className="panel-head">
            <div className="panel-title">Recent activity</div>
          </div>
          <div className="panel-body pad-0">
            {data.activity.length === 0 ? (
              <EmptyState title="No activity yet" hint="Log interactions and news and they'll show up here." />
            ) : (
              <div className="activity-feed" tabIndex={0} role="region" aria-label="Recent activity">
                <div className="rich-list" style={{ padding: '4px 18px' }}>
                  {data.activity.slice(0, 10).map((e) => (
                    <div key={e.id} className="rich-item">
                      <div className={`timeline-icon ti-${e.type === 'interaction' ? 'call' : e.type}`}>
                        {e.type === 'news' ? <Bell size={14} /> : e.type === 'reminder' ? <Check size={14} /> : <PhoneCall size={14} />}
                      </div>
                      <div className="rich-main grow">
                        <div className="text-sm">
                          <b style={{ cursor: 'pointer' }} onClick={() => navigate(`/people/${e.person_id}`)}>
                            {e.person_name}
                          </b>{' '}
                          {activityVerb(e.type, e.sublabel)}
                          {e.text && <span className="text-muted"> — {e.text}</span>}
                        </div>
                        <div className="meta">{formatShortDate(e.date)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="panel" style={{ gridColumn: 'span 3' }}>
          <div className="panel-head">
            <div className="panel-title">Interactions per month</div>
          </div>
          <div className="panel-body">
            {chartData.every((d) => d.interactions === 0) ? (
              <EmptyState title="No interactions in the last six months" hint="Log an interaction and this chart will fill in." />
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--gray-200)" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--gray-500)' }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} tick={{ fontSize: 11, fill: 'var(--gray-500)' }} />
                    <Tooltip cursor={{ fill: 'var(--gray-100)' }} />
                    <Bar dataKey="interactions" fill="#209dd7" radius={[5, 5, 0, 0]} maxBarSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="panel" style={{ gridColumn: 'span 3' }}>
          <div className="panel-head">
            <div className="panel-title">People per circle</div>
            <div className="chart-legend">
              <span><span className="legend-dot" style={{ background: 'var(--gray-300)' }} />Total</span>
              <span><span className="legend-dot" style={{ background: 'var(--red)' }} />Overdue</span>
            </div>
          </div>
          <div className="panel-body">
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={circleData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--gray-200)" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--gray-500)' }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} tick={{ fontSize: 11, fill: 'var(--gray-500)' }} />
                  <Tooltip cursor={{ fill: 'var(--gray-100)' }} />
                  <Bar dataKey="total" name="Total" fill="#d1d5db" radius={[5, 5, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="overdue" name="Overdue" fill="#c0564f" radius={[5, 5, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {loggingPerson && (
        <InteractionModal
          person={loggingPerson}
          onClose={() => setLoggingFor(null)}
          onSaved={() => {
            setLoggingFor(null)
            load()
          }}
        />
      )}
    </>
  )
}

function activityVerb(type: string, sublabel: string): string {
  if (type === 'news') return ''
  if (type === 'reminder') return 'completed a reminder'
  switch (sublabel) {
    case 'call':
      return 'had a call'
    case 'message':
      return 'messaged'
    case 'email':
      return 'emailed'
    case 'meetup':
      return 'met up'
    default:
      return 'logged an interaction'
  }
}
