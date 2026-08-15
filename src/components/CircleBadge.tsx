import { CIRCLE_LABELS } from '../../shared/logic';
import type { Circle } from '../../shared/types';

export default function CircleBadge({ circle }: { circle: Circle }) {
  return <span className={'circle-badge circle-' + circle}>{CIRCLE_LABELS[circle]}</span>;
}
