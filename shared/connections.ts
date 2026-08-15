export const CONNECTION_LABELS = [
  'partner',
  'parent',
  'child',
  'sibling',
  'colleague',
  'friend',
  'introduced me to',
] as const

export type ConnectionLabel = (typeof CONNECTION_LABELS)[number]

const REVERSE: Record<string, string> = {
  partner: 'partner',
  parent: 'child',
  child: 'parent',
  sibling: 'sibling',
  colleague: 'colleague',
  friend: 'friend',
  'introduced me to': 'introduced me to',
}

export function reverseLabel(label: string): string {
  return REVERSE[label] ?? label
}

function describeForward(label: string, a: string, b: string): string {
  switch (label) {
    case 'partner':
      return `${a} is ${b}'s partner`
    case 'parent':
      return `${a} is ${b}'s parent`
    case 'child':
      return `${a} is ${b}'s child`
    case 'sibling':
      return `${a} is ${b}'s sibling`
    case 'colleague':
      return `${a} is a colleague of ${b}`
    case 'friend':
      return `${a} is a friend of ${b}`
    case 'introduced me to':
      return `${a} introduced me to ${b}`
    default:
      return `${a} → ${b} (${label})`
  }
}

/**
 * Describe a connection as seen from the viewer's page. The stored edge means
 * person_a is person_b's `label`; from the other side it reads reversed.
 */
export function describeConnectionFrom(
  connection: { label: string; person_a_id: number; person_b_id: number },
  names: Record<number, string>,
  viewerId: number,
): string {
  const a = names[connection.person_a_id]
  const b = names[connection.person_b_id]
  if (!a || !b) return ''
  if (connection.label === 'introduced me to') {
    return `${a} introduced me to ${b}`
  }
  if (viewerId === connection.person_a_id) {
    return describeForward(connection.label, a, b)
  }
  switch (connection.label) {
    case 'parent':
      return `${b} is ${a}'s child`
    case 'child':
      return `${b} is ${a}'s parent`
    default:
      return describeForward(connection.label, b, a)
  }
}
