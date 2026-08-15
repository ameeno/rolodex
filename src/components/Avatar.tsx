import { useState } from 'react';
import { colorForName, initialsOf } from '../../shared/logic';

interface AvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: number;
  className?: string;
}

/** Photo with initials-on-color fallback. Photos are small and local, so an
 * <img> is the pragmatic choice; on error we swap in the initials block. */
export default function Avatar({ name, photoUrl, size = 40, className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) };
  if (photoUrl && !failed) {
    return (
      <img
        className={'avatar ' + (className ?? '')}
        src={photoUrl}
        alt={name}
        style={style}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div
      className={'avatar avatar-fallback ' + (className ?? '')}
      style={{ ...style, backgroundColor: colorForName(name) }}
      aria-label={name}
    >
      {initialsOf(name)}
    </div>
  );
}
