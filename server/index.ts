import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import express from 'express'
import { RolodexDb } from './db'
import { seed, ensureSpecialSeeds } from './seed'
import type {
  PersonInput,
  UpcomingDateInfo,
  WhoToContact,
} from '../shared/types'
import { CIRCLES, DATE_KIND_LABELS, INTERACTION_TYPES, DATE_KINDS } from '../shared/constants'
import { describeConnectionFrom, CONNECTION_LABELS } from '../shared/connections'
import { upcomingDates } from '../shared/dates'
import { detectDuplicates } from '../shared/import'
import { startOfDay, subMonths } from 'date-fns'

const app = express()
const PORT = Number(process.env.PORT ?? 3001)

const DATA_DIR = path.resolve(import.meta.dirname, '../data')
const DB_PATH = path.join(DATA_DIR, 'rolodex.sqlite')

if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })

const db = RolodexDb.open(DB_PATH)

if (db.countPeople() === 0) {
  seed(db)
  ensureSpecialSeeds(db)
}

app.use(express.json({ limit: '50mb' }))

function namesMap(): Record<number, string> {
  const m: Record<number, string> = {}
  for (const p of db.listPeople()) m[p.id] = `${p.first_name} ${p.last_name}`.trim()
  return m
}

function personDetail(id: number) {
  const person = db.getPerson(id)
  if (!person) return null
  const enriched = db.enrichPerson(person)
  const today = startOfDay(new Date())
  const dates = db.listDates(id)
  const upcoming = upcomingDates(dates, today, 365)
  const upcoming30 = upcoming.filter((u) => u.days <= 30)
  const giftIdeas = db
    .listGifts(id)
    .filter((g) => g.status === 'idea')
    .map((g) => ({ gift: g, date: upcoming30[0] }))
    .filter((x) => x.date)

  const rawConnections = db.listConnections(id)
  const names = namesMap()
  const connections = rawConnections.map((c) => {
    const fromViewer = c.person_a_id === id
    const otherId = fromViewer ? c.person_b_id : c.person_a_id
    return {
      connection: { id: c.id, person_a_id: c.person_a_id, person_b_id: c.person_b_id, label: c.label },
      other_person: {
        id: otherId,
        first_name: c.other_first,
        last_name: c.other_last,
        photo: c.other_photo,
      },
      description: describeConnectionFrom(
        { label: c.label, person_a_id: c.person_a_id, person_b_id: c.person_b_id },
        names,
        id,
      ),
      from_viewer: fromViewer,
    }
  })

  return {
    ...enriched,
    interactions: db.listInteractions(id),
    facts: db.listFacts(id),
    news: db.listNews(id),
    dates,
    reminders: db.listReminders(id),
    gifts: db.listGifts(id),
    connections,
    upcoming_dates: upcoming,
    gift_ideas: giftIdeas.map((g) => ({ gift: g.gift, date: g.date! })),
  }
}

function listPeopleQuery(search?: string, circle?: string, tag?: string) {
  const today = startOfDay(new Date())
  let people = db.listPeopleWithMeta(today)
  if (circle) people = people.filter((p) => p.circle === circle)
  if (tag) people = people.filter((p) => p.tags.includes(tag))
  if (search) {
    const q = search.toLowerCase()
    people = people.filter((p) =>
      [p.first_name, p.last_name, p.company, p.email, p.job_title, p.city, p.phone, ...p.tags]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    )
  }
  return people
}

function todayData() {
  const today = startOfDay(new Date())
  const people = db.listPeopleWithMeta(today)

  const whoToContact: WhoToContact[] = people
    .filter((p) => p.status === 'overdue' || p.status === 'due_soon')
    .map((p) => ({ person: p, days_overdue: p.days_overdue }))
    .sort((a, b) => b.days_overdue - a.days_overdue)

  const upcoming: { person: (typeof people)[number]; date: UpcomingDateInfo }[] = []
  for (const p of people) {
    for (const u of db.upcomingForPerson(p.id, today, 30)) {
      upcoming.push({ person: p, date: u })
    }
  }
  upcoming.sort((a, b) => a.date.days - b.date.days)

  const reminders = db
    .listReminders()
    .filter((r) => !r.done)
    .map((r) => {
      const p = people.find((x) => x.id === r.person_id)
      return { ...r, person_name: p ? `${p.first_name} ${p.last_name}`.trim() : 'Unknown' }
    })
    .filter((r) => r.due_date <= today.toISOString().slice(0, 10))
    .sort((a, b) => (a.due_date < b.due_date ? -1 : 1))

  const activity = db.timeline().slice(0, 20)

  const months: { key: string; count: number }[] = []
  for (let i = 5; i >= 0; i--) {
    const d = subMonths(today, i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    months.push({ key, count: 0 })
  }
  for (const p of people) {
    for (const it of db.listInteractions(p.id)) {
      const d = new Date(it.date)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const m = months.find((x) => x.key === key)
      if (m) m.count++
    }
  }

  const circleOverdue = CIRCLES.map((circle) => {
    const inCircle = people.filter((p) => p.circle === circle)
    return {
      circle,
      total: inCircle.length,
      overdue: inCircle.filter((p) => p.status === 'overdue').length,
    }
  })

  return {
    who_to_contact: whoToContact,
    upcoming_dates: upcoming,
    reminders,
    activity,
    interactions_per_month: months.map((m) => ({ month: m.key, count: m.count })),
    circle_overdue: circleOverdue,
  }
}

// ------------------------------------------------------------- people routes

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/people', (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined
  const circle = typeof req.query.circle === 'string' ? req.query.circle : undefined
  const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined
  res.json(listPeopleQuery(search, circle, tag))
})

app.post('/api/people', (req, res) => {
  try {
    const person = db.createPerson(req.body as PersonInput)
    res.status(201).json(db.enrichPerson(person))
  } catch (e) {
    res.status(400).json({ error: (e as Error).message })
  }
})

app.get('/api/people/:id', (req, res) => {
  const id = Number(req.params.id)
  const detail = personDetail(id)
  if (!detail) return res.status(404).json({ error: 'Person not found' })
  res.json(detail)
})

app.put('/api/people/:id', (req, res) => {
  const id = Number(req.params.id)
  const person = db.updatePerson(id, req.body as PersonInput)
  if (!person) return res.status(404).json({ error: 'Person not found' })
  res.json(db.enrichPerson(person))
})

app.patch('/api/people/:id', (req, res) => {
  const id = Number(req.params.id)
  const person = db.updatePerson(id, req.body as PersonInput)
  if (!person) return res.status(404).json({ error: 'Person not found' })
  res.json(db.enrichPerson(person))
})

app.delete('/api/people/:id', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  db.deletePerson(id)
  res.json({ ok: true })
})

// -------------------------------------------------------- person sub-routes

app.post('/api/people/:id/interactions', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { type, date, notes } = req.body as { type: string; date: string; notes?: string }
  if (!INTERACTION_TYPES.includes(type as never)) {
    return res.status(400).json({ error: 'Invalid interaction type' })
  }
  if (!date) return res.status(400).json({ error: 'Date is required' })
  const created = db.createInteraction(id, { type: type as never, date, notes })
  res.status(201).json(created)
})

app.delete('/api/interactions/:id', (req, res) => {
  db.deleteInteraction(Number(req.params.id))
  res.json({ ok: true })
})

app.post('/api/people/:id/facts', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { content } = req.body as { content?: string }
  if (!content?.trim()) return res.status(400).json({ error: 'Content is required' })
  res.status(201).json(db.createFact(id, content.trim()))
})

app.delete('/api/facts/:id', (req, res) => {
  db.deleteFact(Number(req.params.id))
  res.json({ ok: true })
})

app.post('/api/people/:id/news', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { date, content } = req.body as { date?: string; content?: string }
  if (!content?.trim()) return res.status(400).json({ error: 'Content is required' })
  res.status(201).json(db.createNews(id, { date: date ?? new Date().toISOString().slice(0, 10), content: content.trim() }))
})

app.delete('/api/news/:id', (req, res) => {
  db.deleteNews(Number(req.params.id))
  res.json({ ok: true })
})

app.post('/api/people/:id/dates', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { kind, label, year, month, day } = req.body as {
    kind?: string
    label?: string
    year?: number | null
    month?: number
    day?: number
  }
  if (!kind || !DATE_KINDS.includes(kind as never)) {
    return res.status(400).json({ error: 'Invalid date kind' })
  }
  if (!month || !day || day < 1 || day > 31) {
    return res.status(400).json({ error: 'A valid month and day are required' })
  }
  const labelFinal = label?.trim() || DATE_KIND_LABELS[kind as never]
  res.status(201).json(db.createDate(id, { kind: kind as never, label: labelFinal, year: year ?? null, month, day }))
})

app.delete('/api/dates/:id', (req, res) => {
  db.deleteDate(Number(req.params.id))
  res.json({ ok: true })
})

app.post('/api/people/:id/reminders', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { content, due_date } = req.body as { content?: string; due_date?: string }
  if (!content?.trim() || !due_date) return res.status(400).json({ error: 'Content and due date are required' })
  res.status(201).json(db.createReminder(id, { content: content.trim(), due_date }))
})

app.patch('/api/reminders/:id', (req, res) => {
  const { done } = req.body as { done?: boolean }
  const reminder = db.updateReminder(Number(req.params.id), { done: !!done })
  if (!reminder) return res.status(404).json({ error: 'Reminder not found' })
  res.json(reminder)
})

app.delete('/api/reminders/:id', (req, res) => {
  db.deleteReminder(Number(req.params.id))
  res.json({ ok: true })
})

app.post('/api/people/:id/gifts', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { status, name, occasion, date } = req.body as {
    status?: string
    name?: string
    occasion?: string | null
    date?: string | null
  }
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required' })
  const s = ['idea', 'given', 'received'].includes(status ?? '') ? (status as never) : 'idea'
  res.status(201).json(db.createGift(id, { status: s, name: name.trim(), occasion: occasion ?? null, date: date ?? null }))
})

app.put('/api/gifts/:id', (req, res) => {
  const { status, name, occasion, date } = req.body as {
    status?: string
    name?: string
    occasion?: string | null
    date?: string | null
  }
  const gift = db.updateGift(Number(req.params.id), {
    status: ['idea', 'given', 'received'].includes(status ?? '') ? (status as never) : undefined,
    name: name?.trim() || undefined,
    occasion: occasion !== undefined ? occasion : undefined,
    date: date !== undefined ? date : undefined,
  })
  if (!gift) return res.status(404).json({ error: 'Gift not found' })
  res.json(gift)
})

app.delete('/api/gifts/:id', (req, res) => {
  db.deleteGift(Number(req.params.id))
  res.json({ ok: true })
})

app.post('/api/people/:id/connections', (req, res) => {
  const id = Number(req.params.id)
  if (!db.getPerson(id)) return res.status(404).json({ error: 'Person not found' })
  const { other_person_id, label } = req.body as { other_person_id?: number; label?: string }
  if (!other_person_id || !db.getPerson(other_person_id)) {
    return res.status(400).json({ error: 'A valid person is required' })
  }
  if (other_person_id === id) return res.status(400).json({ error: 'Cannot connect someone to themselves' })
  if (!label || !CONNECTION_LABELS.includes(label as never)) {
    return res.status(400).json({ error: 'Invalid connection label' })
  }
  res.status(201).json(db.createConnection(id, other_person_id, label))
})

app.delete('/api/connections/:id', (req, res) => {
  db.deleteConnection(Number(req.params.id))
  res.json({ ok: true })
})

// -------------------------------------------------------------- aggregation

app.get('/api/today', (_req, res) => {
  res.json(todayData())
})

app.get('/api/timeline', (req, res) => {
  const personId = typeof req.query.personId === 'string' && req.query.personId ? Number(req.query.personId) : undefined
  const type = typeof req.query.type === 'string' ? req.query.type : undefined
  res.json(db.timeline({ personId, type }))
})

app.get('/api/calendar', (req, res) => {
  const year = Number(req.query.year ?? new Date().getFullYear())
  const month = Number(req.query.month ?? new Date().getMonth() + 1)
  const events = db.allDates().map((dt) => {
    const p = db.getPerson(dt.person_id)
    return {
      id: dt.id,
      person_id: dt.person_id,
      person_name: p ? `${p.first_name} ${p.last_name}`.trim() : 'Unknown',
      person_photo: p?.photo ?? null,
      kind: dt.kind,
      label: dt.label,
      month: dt.month,
      day: dt.day,
      year: dt.year,
    }
  })
  res.json({ year, month, events })
})

app.post('/api/import', (req, res) => {
  const { people, resolveDuplicates } = req.body as {
    people: PersonInput[]
    resolveDuplicates?: Record<string, boolean>
  }
  if (!Array.isArray(people)) return res.status(400).json({ error: 'people array required' })
  const existing = db.listPeople()
  const dups = detectDuplicates(people, existing)
  const toCreate = people.filter((_, i) => {
    if (!(i in dups)) return true
    if (resolveDuplicates && resolveDuplicates[String(i)] === true) return true
    return false
  })
  const created = db.importPeople(toCreate)
  res.status(201).json({ created, duplicate_count: Object.keys(dups).length })
})

// ------------------------------------------------------------------ static

const DIST_DIR = path.resolve(import.meta.dirname, '../dist')
if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Rolodex API listening on http://localhost:${PORT}`)
})
