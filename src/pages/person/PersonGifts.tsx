import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Gift as GiftIcon, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api';
import EmptyState from '../../components/EmptyState';
import { ConfirmDialog } from '../../components/Modal';
import { IMPORTANT_DATE_LABELS, nextOccurrence } from '../../../shared/logic';
import { useToast } from '../../components/Toast';
import { formatDate } from '../../format';
import type { GiftStatus, PersonDetail } from '../../../shared/types';

const STATUS_LABELS: Record<GiftStatus, string> = { idea: 'Idea', given: 'Given', received: 'Received' };

export default function PersonGifts({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['person', person.id] });

  const [status, setStatus] = useState<GiftStatus>('idea');
  const [description, setDescription] = useState('');
  const [occasion, setOccasion] = useState('');
  const [date, setDate] = useState('');
  const [deleting, setDeleting] = useState<any | null>(null);

  const create = useMutation({
    mutationFn: () =>
      api.post('/api/people/' + person.id + '/gifts', {
        status,
        description: description.trim(),
        occasion: occasion.trim() || null,
        date: date || null,
      }),
    onSuccess: () => {
      invalidate();
      setDescription('');
      setOccasion('');
      setDate('');
      toast('Gift added');
    },
  });

  const setGiftStatus = useMutation({
    mutationFn: ({ id, s }: { id: string; s: GiftStatus }) => api.put('/api/gifts/' + id, { status: s }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del('/api/gifts/' + id),
    onSuccess: (_d, id) => {
      invalidate();
      setDeleting(null);
      const g = person.gifts.find((x) => x.id === id);
      toast('Gift removed', {
        duration: 8000,
        action: g
          ? {
              label: 'Undo',
              onClick: () =>
                api
                  .post('/api/people/' + person.id + '/gifts', {
                    status: g.status,
                    description: g.description,
                    occasion: g.occasion,
                    date: g.date,
                  })
                  .then(() => invalidate()),
            }
          : undefined,
      });
    },
  });

  // Gift ideas surface when an important date approaches within 30 days.
  const today = new Date().toISOString().slice(0, 10);
  const approaching = person.importantDates
    .map((d) => ({ ...d, occ: nextOccurrence(d.month, d.day, d.year) }))
    .filter((d) => {
      const diff = Math.round((new Date(d.occ.date).getTime() - new Date(today).getTime()) / 86400000);
      return diff >= 0 && diff <= 30;
    })
    .sort((a, b) => (a.occ.date < b.occ.date ? -1 : 1));

  const ideas = person.gifts.filter((g) => g.status === 'idea');
  const surfacing = approaching.length > 0 && ideas.length > 0;

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <GiftIcon size={17} />
          <h2>Gift list</h2>
        </div>
      </div>

      {surfacing && (
        <div className="gift-suggestion">
          <GiftIcon size={16} />
          <div>
            <strong>
              {ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'} for{' '}
              {approaching[0].type === 'birthday' ? person.name.split(' ')[0] + "'s birthday" : (approaching[0].label ?? IMPORTANT_DATE_LABELS[approaching[0].type])}{' '}
              ({formatDate(approaching[0].occ.date)})
            </strong>
            <div className="muted small">
              {ideas.map((g) => g.description).join(' · ')}
            </div>
          </div>
        </div>
      )}

      {person.gifts.length === 0 ? (
        <EmptyState title="No gifts yet">Ideas, things given and things received — with an occasion and a date.</EmptyState>
      ) : (
        <ul className="gift-list">
          {person.gifts.map((g) => (
            <li key={g.id} className="gift-row">
              <div className={'gift-status gift-' + g.status}>{STATUS_LABELS[g.status]}</div>
              <div className="gift-info">
                <strong>{g.description}</strong>
                <div className="muted small">
                  {[g.occasion, g.date ? formatDate(g.date) : null].filter(Boolean).join(' · ') || 'No occasion'}
                </div>
              </div>
              <div className="cell-actions">
                {g.status === 'idea' && (
                  <button className="btn btn-small" title="Mark as given" onClick={() => setGiftStatus.mutate({ id: g.id, s: 'given' })}>
                    <CheckCircle2 size={13} /> Given
                  </button>
                )}
                <button className="icon-button danger" onClick={() => setDeleting(g)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="date-form">
        <h3 className="panel-title-text">Add a gift</h3>
        <div className="form-row">
          <label className="field">
            <span>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as GiftStatus)}>
              <option value="idea">Idea</option>
              <option value="given">Given</option>
              <option value="received">Received</option>
            </select>
          </label>
          <label className="field">
            <span>Description</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Japanese cookbook" />
          </label>
        </div>
        <div className="form-row">
          <label className="field">
            <span>Occasion</span>
            <input value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="e.g. Birthday" />
          </label>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <button className="btn btn-primary" disabled={create.isPending || !description.trim()} onClick={() => create.mutate()}>
          <Plus size={15} /> Add gift
        </button>
      </div>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        title="Delete gift"
        message={deleting ? 'Delete this gift entry?' : ''}
        confirmLabel="Delete"
      />
    </div>
  );
}
