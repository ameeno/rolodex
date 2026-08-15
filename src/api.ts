// Typed API client and data hooks.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ImportPreview,
  PersonDetail,
  PersonSummary,
  TimelineItem,
} from '../shared/types';

export interface TodayData {
  whoToContact: (PersonSummary & { daysOverdue: number | null })[];
  upcomingDates: {
    person: PersonSummary;
    dateId: string;
    dateType: string;
    label: string | null;
    month: number;
    day: number;
    year: number | null;
    occurrence: { date: string; year: number; age: number | null; isMilestone: boolean; shifted: boolean };
    inDays: number;
  }[];
  dueReminders: { id: string; personId: string; text: string; dueDate: string; done: boolean; createdAt: string; person: PersonSummary | null }[];
  activity: TimelineItem[];
  charts: {
    interactionsPerMonth: { month: string; key: string; count: number }[];
    peoplePerCircle: { circle: string; total: number; overdue: number }[];
  };
}

export interface CalendarEntry {
  person: PersonSummary;
  dates: (any & { occurrence: { date: string; year: number; age: number | null; isMilestone: boolean; shifted: boolean } })[];
}

export interface ImportResponse {
  created: PersonDetail[];
  skipped: number;
  total: number;
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = res.statusText || 'Request failed';
    try {
      const body = await res.json();
      if (body && body.error) message = body.error;
    } catch {
      /* keep statusText */
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  get: <T>(path: string) => fetch(path).then((r) => parse<T>(r)),
  post: <T>(path: string, body?: unknown) =>
    fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    }).then((r) => parse<T>(r)),
  put: <T>(path: string, body?: unknown) =>
    fetch(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    }).then((r) => parse<T>(r)),
  del: <T>(path: string) => fetch(path, { method: 'DELETE' }).then((r) => parse<T>(r)),
};

export function usePeople(search?: string, circle?: string, tag?: string) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (circle) params.set('circle', circle);
  if (tag) params.set('tag', tag);
  const qs = params.toString();
  return useQuery({
    queryKey: ['people', qs],
    queryFn: () => api.get<PersonSummary[]>('/api/people' + (qs ? '?' + qs : '')),
  });
}

export function usePerson(id: string | undefined) {
  return useQuery({
    queryKey: ['person', id],
    queryFn: () => api.get<PersonDetail>('/api/people/' + id),
    enabled: !!id,
  });
}

export interface TagsMeta {
  tags: string[];
  colors: Record<string, string>;
  counts: Record<string, number>;
}

export function useTags() {
  return useQuery({ queryKey: ['tags', 'meta'], queryFn: () => api.get<TagsMeta>('/api/tags/meta') });
}

export function useToday() {
  return useQuery({ queryKey: ['today'], queryFn: () => api.get<TodayData>('/api/today') });
}

export function useTimeline(personId?: string, kind?: string) {
  const params = new URLSearchParams();
  if (personId) params.set('personId', personId);
  if (kind) params.set('kind', kind);
  const qs = params.toString();
  return useQuery({
    queryKey: ['timeline', qs],
    queryFn: () => api.get<TimelineItem[]>('/api/timeline' + (qs ? '?' + qs : '')),
  });
}

export function useCalendar() {
  return useQuery({ queryKey: ['calendar'], queryFn: () => api.get<CalendarEntry[]>('/api/calendar') });
}

export function useImportPreview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fileName: string; content: string; mapping?: Record<string, number> }) =>
      api.post<ImportPreview>('/api/import/preview', args),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['people'] }),
  });
}

export function useImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fileName: string; content: string; mapping?: Record<string, number>; skipDuplicates?: boolean }) =>
      api.post<ImportResponse>('/api/import', args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people'] });
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['tags'] });
      qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });
}

export function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries();
}
