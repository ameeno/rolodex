import { CIRCLE_LABELS } from '../../shared/constants'
import type { Circle } from '../../shared/types'

export default function CircleChip({ circle }: { circle: Circle }) {
  return (
    <span className="chip">
      <span className={`circle-dot circle-${circle}`} />
      {CIRCLE_LABELS[circle]}
    </span>
  )
}
