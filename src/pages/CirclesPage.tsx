import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { useDroppable } from '@dnd-kit/core';
import { useDraggable } from '@dnd-kit/core';
import { useState } from 'react';
import { api, usePeople } from '../api';
import Avatar from '../components/Avatar';
import StatusPill from '../components/StatusPill';
import { CIRCLE_LABELS, CIRCLES } from '../../shared/logic';
import { lastContactedText } from '../format';
import type { Circle, PersonSummary } from '../../shared/types';

function Column({ circle, people, overdue }: { circle: Circle; people: PersonSummary[]; overdue: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: circle });
  return (
    <div className={'circle-column' + (isOver ? ' circle-column-over' : '')} ref={setNodeRef}>
      <div className="circle-column-header">
        <h3>{CIRCLE_LABELS[circle]}</h3>
        <span className="circle-column-count">
          {people.length} {people.length === 1 ? 'person' : 'people'}
          {overdue > 0 && <span className="circle-overdue-count">{overdue} overdue</span>}
        </span>
      </div>
      <div className="circle-column-body">
        {people.length === 0 && <p className="muted small circle-empty">Drag someone here</p>}
        {people.map((p) => (
          <PersonCard key={p.id} person={p} />
        ))}
      </div>
    </div>
  );
}

function PersonCard({ person }: { person: PersonSummary }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: person.id,
    data: { circle: person.circle, name: person.name },
  });
  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={'circle-card' + (isDragging ? ' circle-card-dragging' : '')}
    >
      <div className="circle-card-top">
        <Avatar name={person.name} photoUrl={person.photoUrl} size={40} />
        <div className="circle-card-info">
          <Link to={'/people/' + person.id} onClick={(e) => e.stopPropagation()}>
            {person.name}
          </Link>
          <div className="muted small">{person.company ?? (person.city ? person.city : '')}</div>
        </div>
      </div>
      <div className="circle-card-bottom">
        <span className="muted small">{lastContactedText(person.lastContacted)}</span>
        <StatusPill status={person.checkinStatus} />
      </div>
    </div>
  );
}

export default function CirclesPage() {
  const { data: people, isLoading } = usePeople();
  const qc = useQueryClient();
  const [active, setActive] = useState<{ id: string; name: string; circle: Circle } | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const moveMutation = useMutation({
    mutationFn: ({ id, circle }: { id: string; circle: Circle }) => api.put('/api/people/' + id, { circle }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people'] });
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['person'] });
    },
  });

  const columns = useMemo(() => {
    const map: Record<Circle, { people: PersonSummary[]; overdue: number }> = {
      inner: { people: [], overdue: 0 },
      close: { people: [], overdue: 0 },
      wider: { people: [], overdue: 0 },
      distant: { people: [], overdue: 0 },
    };
    for (const p of people ?? []) {
      const col = map[p.circle];
      if (!col) continue;
      col.people.push(p);
      if (p.checkinStatus === 'overdue') col.overdue += 1;
    }
    for (const c of CIRCLES) {
      map[c].people.sort((a, b) => a.name.localeCompare(b.name));
    }
    return map;
  }, [people]);

  const onDragStart = (e: DragStartEvent) => {
    const p = people?.find((x) => x.id === e.active.id);
    if (p) setActive({ id: p.id, name: p.name, circle: p.circle });
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActive(null);
    const overId = e.over?.id as Circle | undefined;
    if (!overId || !CIRCLES.includes(overId)) return;
    const personId = String(e.active.id);
    const current = people?.find((p) => p.id === personId);
    if (!current || current.circle === overId) return;
    moveMutation.mutate({ id: personId, circle: overId });
  };

  if (isLoading) return <div className="page-loading">Loading circles…</div>;

  return (
    <div className="page">
      <header className="page-header">
        <h1>Circles</h1>
        <p className="muted">
          Your people from closest outwards. Drag a card to another column to change their circle — it decides how
          often you check in.
        </p>
      </header>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
        <div className="circles-board">
          {CIRCLES.map((c) => (
            <Column key={c} circle={c} people={columns[c].people} overdue={columns[c].overdue} />
          ))}
        </div>
        <DragOverlay>
          {active ? (
            <div className="circle-card circle-card-overlay">
              <div className="circle-card-top">
                <Avatar name={active.name} size={40} />
                <div className="circle-card-info">
                  <span>{active.name}</span>
                </div>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
