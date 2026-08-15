import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Cake, Star } from 'lucide-react'
import type { ImportantDateKind } from '../../shared/types'
import { get } from '../api'
import { formatShortDate } from '../lib/format'
import { DATE_KIND_LABELS } from '../../shared/constants'
import { isoDate, safeDate } from '../../shared/dates'

interface CalEvent {
  id: number
  person_id: number
  person_name: string
  person_photo: string | null
  kind: ImportantDateKind
  label: string
  month: number
  day: number
  year: number | null
}

export default function CalendarPage() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<CalEvent[]>([])
  const [view, setView] = useState(() => {
    const d = new Date()
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
  })
  const today = new Date()

  useEffect(() => {
    get<{ events: CalEvent[] }>(`/api/calendar?year=${view.year}&month=${view.month}`)
      .then((res) => setEvents(res.events))
      .catch(() => {})
  }, [view])

  const monthEvents = useMemo(() => {
    const m = new Map<string, CalEvent[]>()
    for (const e of events) {
      const key = isoDate(safeDate(view.year, e.month, e.day))
      const arr = m.get(key) ?? []
      arr.push(e)
      m.set(key, arr)
    }
    return m
  }, [events, view])

  const cells = useMemo(() => {
    const first = new Date(view.year, view.month - 1, 1)
    const startDow = first.getDay()
    const daysInMonth = new Date(view.year, view.month, 0).getDate()
    const daysInPrev = new Date(view.year, view.month - 1, 0).getDate()
    const list: { day: number; month: number; inMonth: boolean }[] = []
    for (let i = startDow - 1; i >= 0; i--) {
      list.push({ day: daysInPrev - i, month: view.month - 1, inMonth: false })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ day: d, month: view.month, inMonth: true })
    }
    while (list.length % 7 !== 0) {
      const tail = list.length + 1
      list.push({ day: tail - (startDow + daysInMonth), month: view.month + 1, inMonth: false })
    }
    return list
  }, [view])

  const prev = () => setView((v) => (v.month === 1 ? { year: v.year - 1, month: 12 } : { ...v, month: v.month - 1 }))
  const next = () => setView((v) => (v.month === 12 ? { year: v.year + 1, month: 1 } : { ...v, month: v.month + 1 }))
  const goToday = () => {
    const d = new Date()
    setView({ year: d.getFullYear(), month: d.getMonth() + 1 })
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Calendar</h1>
          <div className="page-sub">Birthdays and important dates, month by month</div>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={goToday}>Today</button>
        </div>
      </div>

      <div className="panel">
        <div className="cal-head">
          <button className="btn btn-ghost" onClick={prev} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <h2 style={{ fontSize: 18 }}>
            {new Date(view.year, view.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h2>
          <button className="btn btn-ghost" onClick={next} aria-label="Next month">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="calendar-wrap">
          <div className="cal-weekday-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="cal-weekday">{d}</div>
            ))}
          </div>
          <div className="calendar-grid">
            {cells.map((c, i) => {
              const key = isoDate(safeDate(view.year, c.month, c.day))
              const evs = c.inMonth ? monthEvents.get(key) : undefined
              const isToday = c.inMonth && key === isoDate(today)
              return (
                <div key={i} className={`cal-cell${c.inMonth ? '' : ' other-month'}${isToday ? ' today' : ''}`}>
                  <div className="cal-day">{c.day}</div>
                  {evs?.map((e) => (
                    <div
                      key={e.id}
                      className={`cal-event kind-${e.kind}`}
                      title={`${e.label} — ${e.person_name}`}
                      onClick={() => navigate(`/people/${e.person_id}`)}
                    >
                      {e.kind === 'birthday' ? <Cake size={11} /> : <Star size={11} />} {e.person_name.split(' ')[0]} {e.label === 'Birthday' ? '' : '· ' + shortLabel(e.label)}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {events.length > 0 && (
        <div className="panel mt-3">
          <div className="panel-head">
            <div className="panel-title">This month</div>
          </div>
          <div className="panel-body pad-0">
            <div className="rich-list" style={{ padding: '4px 18px' }}>
              {events
                .filter((e) => e.month === view.month)
                .sort((a, b) => a.day - b.day)
                .map((e) => (
                  <div key={e.id} className="rich-item" style={{ cursor: 'pointer' }} onClick={() => navigate(`/people/${e.person_id}`)}>
                    <div className={`timeline-icon ti-news`}>
                      {e.kind === 'birthday' ? <Cake size={15} /> : <Star size={15} />}
                    </div>
                    <div className="rich-main grow">
                      <div className="text">
                        <b>{e.person_name}</b> — {e.label}
                      </div>
                      <div className="meta">
                        {formatShortDate(isoDate(safeDate(view.year, e.month, e.day)))}
                        {e.kind !== 'birthday' && ` · ${DATE_KIND_LABELS[e.kind]}`}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function shortLabel(label: string): string {
  const m = label.match(/^(.*)'s birthday$/i)
  return m ? m[1] : label
}
