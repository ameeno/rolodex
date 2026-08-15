import { Inbox } from 'lucide-react'

export default function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="empty">
      <Inbox size={30} />
      <div className="empty-title">{title}</div>
      {hint && <div className="text-sm text-muted">{hint}</div>}
    </div>
  )
}
