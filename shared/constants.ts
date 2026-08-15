import type { Cadence, Circle, GiftStatus, ImportantDateKind, InteractionType } from './types'

export const CIRCLES: Circle[] = ['inner', 'close', 'wider', 'distant']

export const CIRCLE_LABELS: Record<Circle, string> = {
  inner: 'Inner',
  close: 'Close',
  wider: 'Wider',
  distant: 'Distant',
}

export const CIRCLE_ORDER: Record<Circle, number> = { inner: 0, close: 1, wider: 2, distant: 3 }

export const CIRCLE_DEFAULT_CADENCE: Record<Circle, Cadence> = {
  inner: 'monthly',
  close: 'quarterly',
  wider: 'biyearly',
  distant: 'yearly',
}

export const CADENCES: Cadence[] = ['monthly', 'quarterly', 'biyearly', 'yearly']

export const CADENCE_LABELS: Record<Cadence, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  biyearly: 'Every 6 months',
  yearly: 'Yearly',
}

export const CADENCE_DAYS: Record<Cadence, number> = {
  monthly: 30,
  quarterly: 91,
  biyearly: 182,
  yearly: 365,
}

export const INTERACTION_TYPES: InteractionType[] = ['call', 'message', 'email', 'meetup', 'other']

export const INTERACTION_LABELS: Record<InteractionType, string> = {
  call: 'Call',
  message: 'Message',
  email: 'Email',
  meetup: 'Met up',
  other: 'Other',
}

export const DATE_KINDS: ImportantDateKind[] = [
  'birthday',
  'anniversary',
  'work-anniversary',
  'child-birthday',
  'other',
]

export const DATE_KIND_LABELS: Record<ImportantDateKind, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  'work-anniversary': 'Work anniversary',
  'child-birthday': "Child's birthday",
  other: 'Other',
}

export const GIFT_STATUSES: GiftStatus[] = ['idea', 'given', 'received']

export const GIFT_STATUS_LABELS: Record<GiftStatus, string> = {
  idea: 'Idea',
  given: 'Given',
  received: 'Received',
}

export const BRAND = {
  amber: '#ecad0a',
  blue: '#209dd7',
  purple: '#753991',
}

export const STATUS_LABELS: Record<string, string> = {
  in_touch: 'In touch',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  snoozed: 'Snoozed',
  off: 'Check-ins off',
}

export const AVATAR_COLORS = [
  '#1a76a8',
  '#5d2c75',
  '#8a6600',
  '#9e5626',
  '#1f6f3d',
  '#3a5f9e',
  '#80405f',
  '#3b7a75',
]
