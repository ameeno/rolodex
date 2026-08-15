import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PhoneCall, CheckCircle2 } from 'lucide-react'
import type { PersonWithMeta, TimelineEvent } from '../../shared/types'
import { get } from '../api'
import Avatar from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import { fullName, formatDate } from '../lib/format'

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'interaction', label: 'Interactions' },
  { value: 'call', label: 'Calls' },
  { value: 'message', label: 'Messages' },
  { value: 'email', label: 'Emails' },
  { value: 'meetup', label: 'Meet-ups' },
  { value: 'news', label: 'News' },
  { value: 'reminder', label: 'Completed reminders' },
]

export default function TimelinePage() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<TimelineEvent[] | null>(null)
  const [people, setPeople] = useState<PersonWithMeta[]>([])
  const [personId, setPersonId] = useState<number | ''>('')
  const [type, setType] = useState('')

  useEffect(() => {
    get<PersonWithMeta[]>('/api/people').then(setPeople).catch(() => {})
  }, [])

  useEffect(() => {
    const q = new URLSearchParams()
    if (personId) q.set('personId', String(personId))
    if (type) q.set('type', type)
    get<TimelineEvent[]>(`/api/timeline?${q.toString()}`)
      .then(setEvents)
      .catch(() => setEvents([]))
  }, [personId, type])

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Timeline</h1>
          <div className="page-sub">Everything that's happened, across everyone</div>
        </div>
        <div className="page-actions">
          <select className="select" aria-label="Filter by person" style={{ width: 190 }} value={personId} onChange={(e) => setPersonId(e.target.value === '' ? '' : Number(e.target.value))}>
            <option value="">All people</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {fullName(p.first_name, p.last_name)}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Filter by type" style={{ width: 180 }} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="panel">
        <div className="panel-body pad-0">
          {!events ? (
            <div className="empty">Loading…</div>
          ) : events.length === 0 ? (
            <EmptyState title="Nothing here yet" hint="Interactions, news and completed reminders will appear here, newest first." />
          ) : (
            <div className="rich-list" style={{ padding: '6px 20px', maxHeight: 'calc(100vh - 240px)', overflowY: 'auto' }}>
              {events.map((e) => (
                <div key={e.id} className="rich-item">
                  <EventIcon type={e.type} sublabel={e.sublabel} />
                  <div className="rich-main grow">
                    <div className="text">
                      <a
                        onClick={(ev) => {
                          ev.preventDefault()
                          navigate(`/people/${e.person_id}`)
                        }}
                        href={`/people/${e.person_id}`}
                        style={{ fontWeight: 600, cursor: 'pointer' }}
                      >
                        {e.person_name}
                      </a>{' '}
                      {eventVerb(e)}
                    </div>
                    {e.text && <div className="text-sm text-muted" style={{ marginTop: 2 }}>{e.text}</div>}
                    <div className="meta">{formatDate(e.date)}</div>
                  </div>
                  <Avatar first={e.person_name.split(' ')[0]} last={e.person_name.split(' ').slice(1).join(' ')} photo={e.person_photo} size="xs" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function EventIcon({ type, sublabel }: { type: string; sublabel: string }) {
  if (type === 'news') {
    return (
      <div className="timeline-icon ti-news">
        <CheckCircle2 size={15} />
      </div>
    )
  }
  if (type === 'reminder') {
    return (
      <div className="timeline-icon ti-reminder">
        <CheckCircle2 size={15} />
      </div>
    )
  }
  const cls = sublabel && ['call', 'message', 'email', 'meetup', 'other'].includes(sublabel) ? sublabel : 'other'
  return (
    <div className={`timeline-icon ti-${cls}`}>
      <PhoneCall size={15} />
    </div>
  )
}

function eventVerb(e: TimelineEvent): string {
  switch (e.type) {
    case 'news':
      return ''
    case 'reminder':
      return 'completed a reminder'
    case 'interaction':
      switch (e.sublabel) {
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
    default:
      return ''
  }
}
