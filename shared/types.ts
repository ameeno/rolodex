// Shared type definitions used by the server, client and tests.

export type Circle = 'inner' | 'close' | 'wider' | 'distant';

export type InteractionType = 'call' | 'message' | 'email' | 'meetup' | 'other';

export type ImportantDateType =
  | 'birthday'
  | 'anniversary'
  | 'work_anniversary'
  | 'child_birthday'
  | 'other';

export type GiftStatus = 'idea' | 'given' | 'received';

export type ConnectionLabel =
  | 'partner'
  | 'parent'
  | 'child'
  | 'sibling'
  | 'colleague'
  | 'introduced';

export type CheckinStatus = 'in_touch' | 'due_soon' | 'overdue' | 'off' | 'snoozed';

/** The subset of a person used by the pure check-in status function. */
export interface StatusInput {
  circle: Circle;
  cadenceOverrideDays: number | null;
  checkinsEnabled: boolean;
  snoozeUntil: string | null; // ISO date or null
  lastContacted: string | null; // ISO date or null
}

export interface PersonSummary extends StatusInput {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  company: string | null;
  city: string | null;
  timezone: string | null;
  metWhere: string | null;
  metWhen: string | null;
  notes: string | null;
  tags: string[];
  hasPhoto: boolean;
  photoUrl: string | null;
  latestNews: { id: string; text: string; date: string } | null;
  checkinStatus: CheckinStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PersonDetail extends PersonSummary {
  interactions: Interaction[];
  importantDates: ImportantDate[];
  facts: Fact[];
  news: NewsItem[];
  reminders: Reminder[];
  gifts: Gift[];
  connections: ConnectionView[];
}

export interface Interaction {
  id: string;
  personId: string;
  type: InteractionType;
  date: string;
  notes: string | null;
  createdAt: string;
}

export interface ImportantDate {
  id: string;
  personId: string;
  type: ImportantDateType;
  label: string | null;
  month: number;
  day: number;
  year: number | null;
  createdAt: string;
}

export interface Fact {
  id: string;
  personId: string;
  text: string;
  createdAt: string;
}

export interface NewsItem {
  id: string;
  personId: string;
  text: string;
  date: string;
  createdAt: string;
}

export interface Reminder {
  id: string;
  personId: string;
  text: string;
  dueDate: string;
  done: boolean;
  repeat?: 'none' | 'weekly' | 'monthly' | 'yearly';
  createdAt: string;
}

export interface Gift {
  id: string;
  personId: string;
  status: GiftStatus;
  description: string;
  occasion: string | null;
  date: string | null;
  createdAt: string;
}

export interface ConnectionView {
  id: string;
  otherPersonId: string;
  otherName: string;
  otherPhotoUrl: string | null;
  otherHasPhoto: boolean;
  /** How the other person relates to this one, e.g. 'parent of' / 'child of' / 'partner'. */
  relation: string;
  /** The stored label as written from person A to person B. */
  label: ConnectionLabel;
  reverse: boolean;
}

/** An item in the global timeline. */
export interface TimelineItem {
  id: string;
  kind: 'interaction' | 'news' | 'reminder';
  personId: string;
  personName: string;
  personPhotoUrl: string | null;
  personHasPhoto: boolean;
  date: string;
  /** Interaction type for interactions, 'news' for news, 'reminder' for completed reminders. */
  type: string;
  text: string;
  notes: string | null;
  createdAt: string;
}

export interface DateOccurrence {
  /** The ISO date of the next occurrence (shifted to 28 Feb in non-leap years for Feb 29). */
  date: string;
  /** Calendar year the occurrence falls in. */
  year: number;
  /** Age reached at this occurrence, when the birth year is known. */
  age: number | null;
  /** True when the age reached this year ends in zero (milestone birthday). */
  isMilestone: boolean;
  /** True when the date was shifted (Feb 29 in a non-leap year). */
  shifted: boolean;
}

/** A draft person produced by an import. */
export interface ImportDraft {
  rowIndex: number;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  city: string | null;
  birthday: string | null; // 'YYYY-MM-DD' or 'MM-DD'
  notes: string | null;
  tags: string[];
  photoDataUrl: string | null; // data URL extracted from a vCard (if any)
  status: 'new' | 'duplicate';
  matchedPersonId: string | null;
  matchedPersonName: string | null;
  reasons: string[];
}

export interface ColumnInfo {
  index: number;
  header: string;
  sample: string;
}

export interface ImportPreview {
  fileName: string;
  format: 'csv' | 'vcard';
  columns: ColumnInfo[];
  drafts: ImportDraft[];
  rawRows: number;
  duplicateCount: number;
  newCount: number;
}
