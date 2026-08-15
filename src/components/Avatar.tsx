import { colorFromName, initials } from '../lib/format'

interface AvatarProps {
  first?: string | null
  last?: string | null
  photo?: string | null
  name?: string
  size?: 'xs' | 'md' | 'lg' | 'sm'
  className?: string
}

export default function Avatar({ first, last, photo, name, size = 'sm', className = '' }: AvatarProps) {
  const fn = name ?? `${first ?? ''} ${last ?? ''}`.trim()
  if (photo) {
    return (
      <span className={`avatar ${size} ${className}`}>
        <img src={photo} alt={fn} />
      </span>
    )
  }
  return (
    <span className={`avatar ${size} ${className}`} style={{ background: colorFromName(fn || '?') }}>
      {initials(first ?? '', last ?? '')}
    </span>
  )
}
