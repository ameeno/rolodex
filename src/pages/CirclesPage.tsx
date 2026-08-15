import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DndContext,
  PointerSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  useDroppable,
  useDraggable,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { Circle, PersonWithMeta } from '../../shared/types'
import { CIRCLES, CIRCLE_LABELS } from '../../shared/constants'
import { get, patch } from '../api'
import Avatar from '../components/Avatar'
import StatusBadge from '../components/StatusBadge'
import { useToast } from '../components/Toast'
import { fullName, daysAgoLabel } from '../lib/format'

export default function CirclesPage() {
  const { toast } = useToast()
  const [people, setPeople] = useState<PersonWithMeta[] | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  )

  const load = async () => {
    try {
      setPeople(await get<PersonWithMeta[]>('/api/people'))
    } catch {
      toast('Could not load people', 'error')
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const byCircle = useMemo(() => {
    const m: Record<Circle, PersonWithMeta[]> = { inner: [], close: [], wider: [], distant: [] }
    for (const p of people ?? []) {
      m[p.circle].push(p)
    }
    return m
  }, [people])

  const onDragEnd = async (e: DragEndEvent) => {
    const personId = Number(e.active.id)
    const overId = e.over?.id
    if (!overId || typeof overId !== 'string' || !CIRCLES.includes(overId as Circle)) return
    const target = overId as Circle
    const person = people?.find((p) => p.id === personId)
    if (!person || person.circle === target) return
    const prev = people
    setPeople((list) => (list ?? []).map((p) => (p.id === personId ? { ...p, circle: target } : p)))
    try {
      await patch(`/api/people/${personId}`, { circle: target })
      toast(`${fullName(person.first_name, person.last_name)} moved to ${CIRCLE_LABELS[target].toLowerCase()}`)
      load()
    } catch {
      setPeople(prev)
      toast('Could not update circle', 'error')
    }
  }

  if (!people) return <h1 className="page-title">Circles</h1>

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Circles</h1>
          <div className="page-sub">Drag a person to another circle to change how often you check in</div>
        </div>
      </div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="circles-board">
          {CIRCLES.map((circle) => (
            <CircleColumn
              key={circle}
              circle={circle}
              people={byCircle[circle]}
            />
          ))}
        </div>
      </DndContext>
    </>
  )
}

function CircleColumn({
  circle,
  people,
}: {
  circle: Circle
  people: PersonWithMeta[]
}) {
  const navigate = useNavigate()
  const { setNodeRef, isOver } = useDroppable({ id: circle })
  const overdue = people.filter((p) => p.status === 'overdue').length
  const dueSoon = people.filter((p) => p.status === 'due_soon').length

  return (
    <div ref={setNodeRef} className={`circle-col${isOver ? ' dragover' : ''}`}>
      <div className="circle-col-head">
        <span className="c-name">
          <span className={`circle-dot circle-${circle}`} />
          {CIRCLE_LABELS[circle]}
        </span>
        <span className="c-count">
          {people.length} {overdue > 0 && <span style={{ color: 'var(--red)', fontWeight: 700 }}>· {overdue} overdue</span>}
          {overdue === 0 && dueSoon > 0 && <span style={{ color: '#8a6200' }}>· {dueSoon} due soon</span>}
        </span>
      </div>
      <div className="circle-col-body">
        {people.map((p) => (
          <ContactCard key={p.id} person={p} onClick={() => navigate(`/people/${p.id}`)} />
        ))}
      </div>
    </div>
  )
}

function ContactCard({ person, onClick }: { person: PersonWithMeta; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: person.id,
    data: { circle: person.circle },
  })
  void isDragging
  return (
    <div
      ref={setNodeRef}
      className={`contact-card${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform) }}
      {...listeners}
      {...attributes}
      onDoubleClick={onClick}
    >
      <Avatar first={person.first_name} last={person.last_name} photo={person.photo} size="sm" />
      <div className="cc-info">
        <div className="cc-name">{fullName(person.first_name, person.last_name)}</div>
        <div className="cc-sub">
          {daysAgoLabel(person.last_contacted)}
        </div>
      </div>
      <StatusBadge status={person.status} />
    </div>
  )
}
