import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'

let fieldSeq = 0

export default function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${fieldSeq++}`
  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<{ id?: string }>, { id })
    : children
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {child}
    </div>
  )
}
