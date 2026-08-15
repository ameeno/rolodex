import type { CheckinStatus } from '../../shared/types';

const LABELS: Record<CheckinStatus, string> = {
  in_touch: 'In touch',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  off: 'Check-ins off',
  snoozed: 'Snoozed',
};

/** Calm status language: soft, muted backgrounds; nothing that screams. */
export default function StatusPill({ status }: { status: CheckinStatus }) {
  return <span className={'status-pill status-' + status}>{LABELS[status] ?? status}</span>;
}
