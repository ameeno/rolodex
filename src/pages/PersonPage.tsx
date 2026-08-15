import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Pencil,
  Trash2,
  PhoneCall,
  Bell,
  CalendarPlus,
  Gift,
  Users,
  Check,
  X,
  Plus,
} from 'lucide-react'
import type { PersonDetail, PersonWithMeta } from '../../shared/types'
import { get, del, patch } from '../api'
import Avatar from '../components/Avatar'
import StatusBadge from '../components/StatusBadge'
import CircleChip from '../components/CircleChip'
import PersonForm from '../components/PersonForm'
import EmptyState from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/Confirm'
import {
  InteractionModal,
  NewsModal,
  FactModal,
  DateModal,
  GiftModal,
  ReminderModal,
  ConnectionModal,
  SnoozeModal,
} from '../components/EntityModals'
import { fullName, formatDate, formatShortDate, daysAgoLabel } from '../lib/format'
import { CIRCLE_LABELS, CADENCE_LABELS } from '../../shared/constants'

type ModalKind =
  | 'interaction'
  | 'news'
  | 'fact'
  | 'date'
  | 'gift'
  | 'reminder'
  | 'connection'
  | 'snooze'
  | null

export default function PersonPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { confirm } = useConfirm()
  const [detail, setDetail] = useState<PersonDetail | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [modal, setModal] = useState<ModalKind>(null)
  const [allPeople, setAllPeople] = useState<PersonWithMeta[]>([])
  const [editing, setEditing] = useState(false)

  const load = useCallback(async () => {
    try {
      setDetail(await get<PersonDetail>(`/api/people/${id}`))
    } catch {
      setNotFound(true)
    }
  }, [id])

  useEffect(() => {
    load()
    get<PersonWithMeta[]>('/api/people').then(setAllPeople).catch(() => {})
  }, [load])

  if (notFound) {
    return (
      <div>
        <button className="btn btn-ghost mb-3" onClick={() => navigate('/people')}>
          <ArrowLeft size={16} /> Back to people
        </button>
        <div className="panel">
          <EmptyState title="Person not found" hint="They may have been deleted." />
        </div>
      </div>
    )
  }

  if (!detail) return null

  const p = detail
  const meta = `${[p.job_title, p.company].filter(Boolean).join(', ')}`
  const location = [p.city, p.time_zone].filter(Boolean).join(' · ')
  const cadenceLabel = p.cadence_override
    ? p.cadence_override === 'off'
      ? 'Check-ins off'
      : CADENCE_LABELS[p.cadence_override]
    : 'Default for circle'

  const removePerson = async () => {
    const ok = await confirm({
      title: `Delete ${fullName(p.first_name, p.last_name)}?`,
      message: 'This removes them and everything you\'ve recorded about them, including any connections others have to them.',
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    try {
      await del(`/api/people/${p.id}`)
      toast('Person deleted')
      navigate('/people')
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  return (
    <>
      <button className="btn btn-ghost mb-2" onClick={() => navigate('/people')}>
        <ArrowLeft size={16} /> People
      </button>

      <div className="panel mb-3" style={{ padding: '22px 24px' }}>
        <div className="flex wrap" style={{ gap: 18, alignItems: 'center' }}>
          <Avatar first={p.first_name} last={p.last_name} photo={p.photo} size="lg" />
          <div className="grow">
            <div className="flex items-center gap-2 wrap">
              <h1 style={{ fontSize: 22 }}>{fullName(p.first_name, p.last_name)}</h1>
              <CircleChip circle={p.circle} />
              <StatusBadge status={p.status} />
            </div>
            <div className="text-muted mt-1">{meta}</div>
            <div className="text-muted text-sm">{location}</div>
            {p.latest_news && (
              <div className="mt-2" style={{ background: 'var(--gray-100)', borderRadius: 8, padding: '8px 12px', fontSize: 13 }}>
                <span style={{ fontWeight: 700, color: 'var(--gray-700)' }}>Latest news: </span>
                {p.latest_news}
                {p.latest_news_date && <span className="text-muted"> · {daysAgoLabel(p.latest_news_date)}</span>}
              </div>
            )}
          </div>
          <div className="page-actions" style={{ alignItems: 'flex-start' }}>
            <button className="btn btn-primary" onClick={() => setModal('interaction')}>
              <PhoneCall size={15} /> Log interaction
            </button>
            <button className="btn" onClick={() => setModal('news')}>
              <Plus size={15} /> Add news
            </button>
            <button className="btn" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </button>
            <button className="btn" onClick={() => setModal('snooze')}>
              <Bell size={15} /> Snooze
            </button>
            <button className="icon-btn danger" aria-label="Delete" onClick={removePerson}>
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="person-layout">
        <div className="stack">
          <QuickActions onOpen={setModal} />

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                Timeline <span className="count">{p.interactions.length}</span>
              </div>
            </div>
            <div className="panel-body pad-0">
              {p.interactions.length === 0 ? (
                <EmptyState title="No interactions logged yet" hint="Log a call, message or meet-up to get started." />
              ) : (
                <div className="rich-list" style={{ padding: '4px 18px' }}>
                  {p.interactions.map((i) => (
                    <div key={i.id} className="rich-item">
                      <div className={`timeline-icon ti-${i.type}`}>
                        <IconForType type={i.type} />
                      </div>
                      <div className="rich-main grow">
                        <div className="text">{i.notes || 'Logged an interaction'}</div>
                        <div className="meta">{labelOfType(i.type)} · {formatDate(i.date)}</div>
                      </div>
                      <button
                        className="icon-btn"
                        aria-label="Delete"
                        onClick={async () => {
                          await del(`/api/interactions/${i.id}`)
                          toast('Interaction removed')
                          load()
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                Reminders <span className="count">{p.reminders.filter((r) => !r.done).length} open</span>
              </div>
              <button className="btn btn-sm" onClick={() => setModal('reminder')}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="panel-body pad-0">
              {p.reminders.length === 0 ? (
                <EmptyState title="No reminders" hint="Set one for something you need to do about them." />
              ) : (
                <div className="reminder-list" style={{ padding: '4px 18px' }}>
                  {p.reminders.map((r) => (
                    <div key={r.id} className="list-item">
                      <button
                        className={`reminder-check${r.done ? ' done' : ''}`}
                        aria-label={r.done ? `Mark "${r.content}" not done` : `Mark "${r.content}" done`}
                        onClick={async () => {
                          await patch(`/api/reminders/${r.id}`, { done: !r.done })
                          toast(r.done ? 'Marked not done' : 'Reminder complete')
                          load()
                        }}
                      >
                        {r.done && <Check size={12} />}
                      </button>
                      <span className="grow" style={r.done ? { textDecoration: 'line-through', color: 'var(--gray-400)' } : undefined}>
                        {r.content}
                      </span>
                      <span className={`reminder-due${r.due_date < new Date().toISOString().slice(0, 10) && !r.done ? ' overdue' : ''}`}>
                        {r.done ? 'done' : formatShortDate(r.due_date)}
                      </span>
                      <button className="icon-btn" aria-label="Delete" onClick={async () => { await del(`/api/reminders/${r.id}`); toast('Reminder removed'); load() }}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                News <span className="count">{p.news.length}</span>
              </div>
              <button className="btn btn-sm" onClick={() => setModal('news')}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="panel-body pad-0">
              {p.news.length === 0 ? (
                <EmptyState title="Nothing new yet" hint="Record the things that change — a new job, a move, a milestone." />
              ) : (
                <div className="rich-list" style={{ padding: '4px 18px' }}>
                  {p.news.map((n) => (
                    <div key={n.id} className="rich-item">
                      <div className="timeline-icon ti-news">
                        <Check size={16} />
                      </div>
                      <div className="rich-main grow">
                        <div className="text">{n.content}</div>
                        <div className="meta">{formatDate(n.date)}</div>
                      </div>
                      <button className="icon-btn" aria-label="Delete" onClick={async () => { await del(`/api/news/${n.id}`); toast('News removed'); load() }}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="stack">
          {p.gift_ideas.length > 0 && (
            <div className="panel" style={{ borderColor: 'var(--amber)' }}>
              <div className="panel-head" style={{ background: 'var(--amber-soft)', borderColor: 'transparent' }}>
                <div className="panel-title" style={{ color: '#8a6200' }}>
                  <Gift size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
                  Gift ideas — a date is near
                </div>
              </div>
              <div className="panel-body pad-0">
                {p.gift_ideas.map(({ gift, date: d }) => (
                  <div key={gift.id} className="list-item">
                    <div className="grow">
                      <b>{gift.name}</b>
                      <div className="sub">{d.label} in {d.days}d</div>
                    </div>
                    <button
                      className="btn btn-sm"
                      onClick={async () => {
                        await patch(`/api/gifts/${gift.id}`, { status: 'given' })
                        toast('Marked as given')
                        load()
                      }}
                    >
                      Given
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Gift size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
                Gifts <span className="count">{p.gifts.length}</span>
              </div>
              <button className="btn btn-sm" onClick={() => setModal('gift')}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="panel-body pad-0">
              {p.gifts.length === 0 ? (
                <EmptyState title="No gifts yet" hint="Ideas for presents, and things given or received." />
              ) : (
                <div className="gift-list" style={{ padding: '4px 18px' }}>
                  {p.gifts.map((g) => (
                    <div key={g.id} className="list-item">
                      <span className={`chip`} style={{ width: 74, justifyContent: 'center' }}>
                        {g.status === 'idea' ? 'Idea' : g.status === 'given' ? 'Given' : 'Received'}
                      </span>
                      <div className="grow">
                        <b>{g.name}</b>
                        {g.occasion && <div className="sub">{g.occasion}</div>}
                      </div>
                      {g.date && <span className="sub nowrap">{formatShortDate(g.date)}</span>}
                      <button className="icon-btn" aria-label="Delete" onClick={async () => { await del(`/api/gifts/${g.id}`); toast('Gift removed'); load() }}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <CalendarPlus size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
                Important dates <span className="count">{p.dates.length}</span>
              </div>
              <button className="btn btn-sm" onClick={() => setModal('date')}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="panel-body pad-0">
              {p.dates.length === 0 ? (
                <EmptyState title="No important dates" hint="Add a birthday or anniversary so it never slips by." />
              ) : (
                <div className="date-list" style={{ padding: '4px 18px' }}>
                  {p.dates.map((d) => {
                    const next = p.upcoming_dates.find((u) => u.label === d.label)
                    return (
                      <div key={d.id} className="list-item">
                        <div className="grow">
                          <b>{d.label}</b>
                          <div className="sub">
                            {formatMonthDay(d.month, d.day, d.year)}
                            {next?.age != null && ` · turns ${next.age} this year`}
                            {next?.milestone && <span style={{ color: 'var(--purple)', fontWeight: 700 }}> · milestone!</span>}
                          </div>
                        </div>
                        {next && <span className="sub nowrap">{next.days === 0 ? 'today' : `in ${next.days}d`}</span>}
                        <button className="icon-btn" aria-label="Delete" onClick={async () => { await del(`/api/dates/${d.id}`); toast('Date removed'); load() }}>
                          <X size={14} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Users size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
                Connections <span className="count">{p.connections.length}</span>
              </div>
              <button className="btn btn-sm" onClick={() => setModal('connection')}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="panel-body pad-0">
              {p.connections.length === 0 ? (
                <EmptyState title="No connections yet" hint="Link them to the people they know." />
              ) : (
                <div className="conn-list" style={{ padding: '4px 18px' }}>
                  {p.connections.map((c) => (
                    <div key={c.connection.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => navigate(`/people/${c.other_person.id}`)}>
                      <Avatar first={c.other_person.first_name} last={c.other_person.last_name} photo={c.other_person.photo} size="xs" />
                      <div className="grow">
                        <span className="text-sm" style={{ fontWeight: 500 }}>{fullName(c.other_person.first_name, c.other_person.last_name)}</span>
                        <div className="sub">{c.description}</div>
                      </div>
                      <button
                        className="icon-btn"
                        aria-label="Remove connection"
                        onClick={async (e) => {
                          e.stopPropagation()
                          await del(`/api/connections/${c.connection.id}`)
                          toast('Connection removed')
                          load()
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">Facts to remember</div>
              <button className="btn btn-sm" onClick={() => setModal('fact')}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="panel-body pad-0">
              {p.facts.length === 0 ? (
                <EmptyState title="No facts yet" hint="Allergic to shellfish. Partner is Sam. Supports Arsenal." />
              ) : (
                <div className="fact-list" style={{ padding: '4px 18px' }}>
                  {p.facts.map((f) => (
                    <div key={f.id} className="list-item">
                      <div className="grow">{f.content}</div>
                      <button className="icon-btn" aria-label="Delete" onClick={async () => { await del(`/api/facts/${f.id}`); toast('Fact removed'); load() }}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {(p.notes || p.how_met || p.where_met || p.when_met) && (
            <div className="panel">
              <div className="panel-head">
                <div className="panel-title">Details</div>
              </div>
              <div className="panel-body">
                <dl className="kv">
                  {p.how_met && <><dt>How you met</dt><dd>{p.how_met}</dd></>}
                  {p.where_met && <><dt>Where</dt><dd>{p.where_met}</dd></>}
                  {p.when_met && <><dt>When</dt><dd>{p.when_met}</dd></>}
                  <dt>Circle</dt>
                  <dd>{CIRCLE_LABELS[p.circle]} · {cadenceLabel}</dd>
                  {p.email && <><dt>Email</dt><dd><a href={`mailto:${p.email}`}>{p.email}</a></dd></>}
                  {p.phone && <><dt>Phone</dt><dd>{p.phone}</dd></>}
                  {p.tags.length > 0 && (
                    <>
                      <dt>Tags</dt>
                      <dd className="flex gap-1 wrap">{p.tags.map((t) => <span key={t} className="tag">{t}</span>)}</dd>
                    </>
                  )}
                </dl>
                {p.notes && (
                  <>
                    <div className="divider" />
                    <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{p.notes}</div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {modal === 'interaction' && <InteractionModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'news' && <NewsModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'fact' && <FactModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'date' && <DateModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'gift' && <GiftModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'reminder' && <ReminderModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'connection' && <ConnectionModal person={p} allPeople={allPeople} onClose={() => setModal(null)} onSaved={load} />}
      {modal === 'snooze' && <SnoozeModal person={p} onClose={() => setModal(null)} onSaved={load} />}
      {editing && (
        <PersonForm person={p} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load() }} />
      )}
    </>
  )
}

function QuickActions({ onOpen }: { onOpen: (k: Exclude<ModalKind, null>) => void }) {
  const actions: { label: string; kind: Exclude<ModalKind, null> }[] = [
    { label: 'Interaction', kind: 'interaction' },
    { label: 'News', kind: 'news' },
    { label: 'Date', kind: 'date' },
    { label: 'Gift', kind: 'gift' },
    { label: 'Reminder', kind: 'reminder' },
    { label: 'Connection', kind: 'connection' },
  ]
  return (
    <div className="flex gap-1 wrap">
      {actions.map((a) => (
        <button key={a.kind} className="btn btn-sm" onClick={() => onOpen(a.kind)}>
          <Plus size={13} /> {a.label}
        </button>
      ))}
    </div>
  )
}

function IconForType({ type }: { type: string }) {
  switch (type) {
    case 'call':
      return <PhoneCall size={15} />
    case 'message':
      return <Bell size={15} />
    case 'email':
      return <span style={{ fontSize: 13 }}>@</span>
    case 'meetup':
      return <Users size={15} />
    default:
      return <span style={{ fontSize: 13 }}>···</span>
  }
}

function labelOfType(type: string): string {
  switch (type) {
    case 'call':
      return 'Call'
    case 'message':
      return 'Message'
    case 'email':
      return 'Email'
    case 'meetup':
      return 'Met up'
    default:
      return 'Other'
  }
}

function formatMonthDay(month: number, day: number, year?: number | null): string {
  const d = new Date(2000, month - 1, day)
  const label = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
  return year ? `${label}, ${year}` : label
}
