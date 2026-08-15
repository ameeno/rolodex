export type Circle = 'inner' | 'close' | 'wider' | 'distant'
export type Cadence = 'monthly' | 'quarterly' | 'biyearly' | 'yearly'
export type InteractionType = 'call' | 'message' | 'email' | 'meetup' | 'other'
export type ImportantDateKind =
  | 'birthday'
  | 'anniversary'
  | 'work-anniversary'
  | 'child-birthday'
  | 'other'
export type GiftStatus = 'idea' | 'given' | 'received'
export type CheckInStatus = 'in_touch' | 'due_soon' | 'overdue' | 'snoozed' | 'off'

export interface Person {
  id: number
  first_name: string
  last_name: string
  photo: string | null
  email: string | null
  phone: string | null
  job_title: string | null
  company: string | null
  city: string | null
  time_zone: string | null
  circle: Circle
  cadence_override: Cadence | 'off' | null
  snooze_until: string | null
  how_met: string | null
  where_met: string | null
  when_met: string | null
  notes: string | null
  tags: string[]
  created_at: string
  updated_at: string
}

export interface UpcomingDateInfo {
  label: string
  kind: ImportantDateKind
  date: string
  days: number
  age: number | null
  milestone: boolean
}

export interface PersonWithMeta extends Person {
  last_contacted: string | null
  latest_news: string | null
  latest_news_date: string | null
  status: CheckInStatus | null
  days_overdue: number
  next_date: UpcomingDateInfo | null
}

export interface PersonInput {
  first_name: string
  last_name?: string
  photo?: string | null
  email?: string | null
  phone?: string | null
  job_title?: string | null
  company?: string | null
  city?: string | null
  time_zone?: string | null
  circle?: Circle
  cadence_override?: Cadence | 'off' | null
  snooze_until?: string | null
  how_met?: string | null
  where_met?: string | null
  when_met?: string | null
  notes?: string | null
  tags?: string[]
}

export interface Interaction {
  id: number
  person_id: number
  type: InteractionType
  date: string
  notes: string | null
  created_at: string
}

export interface Fact {
  id: number
  person_id: number
  content: string
  created_at: string
}

export interface News {
  id: number
  person_id: number
  date: string
  content: string
  created_at: string
}

export interface ImportantDate {
  id: number
  person_id: number
  kind: ImportantDateKind
  label: string
  year: number | null
  month: number
  day: number
  created_at: string
}

export interface Reminder {
  id: number
  person_id: number
  content: string
  due_date: string
  done: boolean
  completed_at: string | null
  created_at: string
}

export interface Gift {
  id: number
  person_id: number
  status: GiftStatus
  name: string
  occasion: string | null
  date: string | null
  created_at: string
}

export interface Connection {
  id: number
  person_a_id: number
  person_b_id: number
  label: string
  created_at: string
}

export interface PersonDetail extends PersonWithMeta {
  interactions: Interaction[]
  facts: Fact[]
  news: News[]
  dates: ImportantDate[]
  reminders: Reminder[]
  gifts: Gift[]
  connections: {
    connection: Connection
    other_person: { id: number; first_name: string; last_name: string; photo: string | null }
    description: string
    from_viewer: boolean
  }[]
  upcoming_dates: UpcomingDateInfo[]
  gift_ideas: { gift: Gift; date: UpcomingDateInfo }[]
}

export interface TimelineEvent {
  id: string
  type: 'interaction' | 'news' | 'reminder'
  date: string
  person_id: number
  person_name: string
  person_photo: string | null
  text: string
  sublabel: string
}

export interface WhoToContact {
  person: PersonWithMeta
  days_overdue: number
}

export interface TodayData {
  who_to_contact: WhoToContact[]
  upcoming_dates: { person: PersonWithMeta; date: UpcomingDateInfo }[]
  reminders: (Reminder & { person_name: string; person_id: number })[]
  activity: TimelineEvent[]
  interactions_per_month: { month: string; count: number }[]
  circle_overdue: { circle: Circle; total: number; overdue: number }[]
}
