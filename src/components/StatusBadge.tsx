import { STATUS_LABELS } from '../../shared/constants'
import type { CheckInStatus } from '../../shared/types'

export default function StatusBadge({ status }: { status: CheckInStatus | null | undefined }) {
  if (!status || status === 'in_touch') {
    return (
      <span className="status-badge status-in_touch">
        <span className="dot" />
        {status === 'in_touch' ? STATUS_LABELS.in_touch : '—'}
      </span>
    )
  }
  return (
    <span className={`status-badge status-${status}`}>
      <span className="dot" />
      {STATUS_LABELS[status]}
    </span>
  )
}
