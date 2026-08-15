import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { api, usePeople } from '../../api';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { ConfirmDialog } from '../../components/Modal';
import { CONNECTION_LABELS } from '../../../shared/logic';
import { useToast } from '../../components/Toast';
import type { ConnectionLabel, PersonDetail } from '../../../shared/types';

export default function PersonConnections({ person }: { person: PersonDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: people } = usePeople();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['person'] });
    qc.invalidateQueries({ queryKey: ['people'] });
  };

  const [otherId, setOtherId] = useState('');
  const [label, setLabel] = useState<ConnectionLabel>('partner');
  const [deleting, setDeleting] = useState<any | null>(null);

  const create = useMutation({
    mutationFn: () => api.post('/api/connections', { personA: person.id, personB: otherId, label }),
    onSuccess: () => {
      invalidate();
      setOtherId('');
      toast('Connection added');
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del('/api/connections/' + id),
    onSuccess: (_d, id) => {
      invalidate();
      setDeleting(null);
      const c = person.connections.find((x) => x.id === id);
      toast('Connection removed', {
        duration: 8000,
        action: c
          ? {
              label: 'Undo',
              onClick: () =>
                api
                  .post('/api/connections', {
                    personA: person.id,
                    personB: c.otherPersonId,
                    label: c.label,
                  })
                  .then(() => invalidate()),
            }
          : undefined,
      });
    },
  });

  const candidates = (people ?? []).filter((p) => p.id !== person.id);

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <Link2 size={17} />
          <h2>Connections</h2>
        </div>
      </div>

      {person.connections.length === 0 ? (
        <EmptyState title="No connections yet">
          Link people together — partner, parent, child, sibling, colleague — and walk between their pages.
        </EmptyState>
      ) : (
        <ul className="connection-list">
          {person.connections.map((c) => (
            <li key={c.id} className="connection-row">
              <Link to={'/people/' + c.otherPersonId} className="connection-link">
                <Avatar name={c.otherName} photoUrl={c.otherPhotoUrl} size={40} />
                <div>
                  <strong>{c.otherName}</strong>
                  <div className="muted small">{c.relation}</div>
                </div>
              </Link>
              <button className="icon-button danger" onClick={() => setDeleting(c)}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="date-form">
        <h3 className="panel-title-text">Add a connection</h3>
        <div className="form-row">
          <label className="field">
            <span>Person</span>
            <select value={otherId} onChange={(e) => setOtherId(e.target.value)}>
              <option value="">Choose someone…</option>
              {candidates.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Relationship</span>
            <select value={label} onChange={(e) => setLabel(e.target.value as ConnectionLabel)}>
              {Object.entries(CONNECTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted small">
          Recording that {person.name.split(' ')[0]} is {label === 'parent' ? 'the parent of' : label === 'child' ? 'the child of' : label === 'colleague' ? 'a colleague of' : label === 'introduced' ? 'introduced you to' : label === 'sibling' ? 'a sibling of' : 'the partner of'}{' '}
          the person above shows correctly from both pages.
        </p>
        <button className="btn btn-primary" disabled={create.isPending || !otherId} onClick={() => create.mutate()}>
          <Plus size={15} /> Add connection
        </button>
      </div>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        title="Remove connection"
        message={deleting ? 'Remove this connection?' : ''}
        confirmLabel="Remove"
      />
    </div>
  );
}
