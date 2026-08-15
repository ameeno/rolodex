import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Tag, Trash2, Upload } from 'lucide-react';
import { api, usePeople, useTags } from '../api';
import Avatar from '../components/Avatar';
import CircleBadge from '../components/CircleBadge';
import { ConfirmDialog } from '../components/Modal';
import EmptyState from '../components/EmptyState';
import PersonForm, { emptyForm, formFromPerson, type PersonFormValues } from '../components/PersonForm';
import StatusPill from '../components/StatusPill';
import TagList from '../components/TagList';
import TagManager from '../components/TagManager';
import { useToast } from '../components/Toast';
import { CIRCLE_LABELS, CIRCLES } from '../../shared/logic';
import { lastContactedText } from '../format';
import ImportDialog from '../import/ImportDialog';
import type { PersonSummary } from '../../shared/types';

export default function PeoplePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [circle, setCircle] = useState('');
  const [tag, setTag] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const { data: people, isLoading } = usePeople(debouncedSearch || undefined, circle || undefined, tag || undefined);
  const { data: allTags } = useTags();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PersonSummary | null>(null);
  const [deleting, setDeleting] = useState<PersonSummary | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/api/people', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people'] });
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['tags'] });
      qc.invalidateQueries({ queryKey: ['calendar'] });
      setFormOpen(false);
      setEditing(null);
      toast('Person added');
    },
    onError: (e) => setFormError((e as Error).message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) => api.put('/api/people/' + id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people'] });
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['person'] });
      qc.invalidateQueries({ queryKey: ['calendar'] });
      setFormOpen(false);
      setEditing(null);
      toast('Changes saved');
    },
    onError: (e) => setFormError((e as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean; trashId: string | null }>('/api/people/' + id),
    onSuccess: (res, id) => {
      qc.invalidateQueries({ queryKey: ['people'] });
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['timeline'] });
      qc.invalidateQueries({ queryKey: ['calendar'] });
      qc.invalidateQueries({ queryKey: ['tags'] });
      setDeleting(null);
      const name = people?.find((p) => p.id === id)?.name ?? 'Person';
      const trashId = res?.trashId;
      toast(name + ' deleted', {
        duration: 9000,
        action: trashId
          ? {
              label: 'Undo',
              onClick: () => {
                api.post('/api/trash/' + trashId + '/restore').then(() => {
                  qc.invalidateQueries();
                  toast(name + ' restored');
                });
              },
            }
          : undefined,
      });
    },
  });

  const debounceTimer = useMemo(() => ({ current: 0 as unknown as ReturnType<typeof setTimeout> }), []);
  const onSearchChange = (value: string) => {
    setSearch(value);
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => setDebouncedSearch(value.trim()), 250);
  };

  const openAdd = () => {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  };
  const openEdit = (p: PersonSummary) => {
    setEditing(p);
    setFormError(null);
    setFormOpen(true);
  };

  return (
    <div className="page">
      <header className="page-header page-header-row">
        <div>
          <h1>People</h1>
          <p className="muted">{people ? people.length + ' people in your Rolodex' : '…'}</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => setImportOpen(true)}>
            <Upload size={16} /> Import
          </button>
          <button className="btn" onClick={() => setTagManagerOpen(true)} title="Rename, merge, color or remove tags">
            <Tag size={16} /> Tags
          </button>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add person
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            placeholder="Search by name, company or email…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <select value={circle} onChange={(e) => setCircle(e.target.value)} className="toolbar-select" aria-label="Filter by circle">
          <option value="">All circles</option>
          {CIRCLES.map((c) => (
            <option key={c} value={c}>
              {CIRCLE_LABELS[c]}
            </option>
          ))}
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)} className="toolbar-select" aria-label="Filter by tag">
          <option value="">All tags</option>
          {(allTags?.tags ?? []).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {(search || circle || tag) && (
          <button
            className="text-link"
            onClick={() => {
              setSearch('');
              setDebouncedSearch('');
              setCircle('');
              setTag('');
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="page-loading">Loading people…</div>
      ) : !people || people.length === 0 ? (
        <div className="panel">
          <EmptyState title={search || circle || tag ? 'No matching people' : 'No people yet'}>
            {search || circle || tag
              ? 'Try a different search or clear the filters.'
              : 'Add your first person, or import a CSV or vCard file.'}
          </EmptyState>
        </div>
      ) : (
        <div className="panel table-panel">
          <table className="people-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Company</th>
                <th>Circle</th>
                <th>Last contacted</th>
                <th>Latest news</th>
                <th>Status</th>
                <th className="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} onClick={() => navigate('/people/' + p.id)} className="clickable-row">
                  <td>
                    <div className="cell-person">
                      <Avatar name={p.name} photoUrl={p.photoUrl} size={36} />
                      <div>
                        <div className="cell-name">{p.name}</div>
                        <div className="muted small">
                          {p.jobTitle || ''}
                          {p.email && (
                            <>
                              {' '}
                              <a href={'mailto:' + p.email} onClick={(e) => e.stopPropagation()} title={p.email}>
                                {p.email}
                              </a>
                            </>
                          )}
                          {!p.jobTitle && !p.email && '—'}
                        </div>
                        <TagList tags={p.tags.slice(0, 3)} />
                      </div>
                    </div>
                  </td>
                  <td className="muted">{p.company ?? '—'}</td>
                  <td>
                    <CircleBadge circle={p.circle} />
                  </td>
                  <td className="muted">{lastContactedText(p.lastContacted)}</td>
                  <td className="cell-news">
                    <span className="muted">{p.latestNews ? p.latestNews.text : '—'}</span>
                  </td>
                  <td>
                    <StatusPill status={p.checkinStatus} />
                  </td>
                  <td className="cell-actions" onClick={(e) => e.stopPropagation()}>
                    <button className="icon-button" title="Edit" onClick={() => openEdit(p)}>
                      <Pencil size={15} />
                    </button>
                    <button className="icon-button danger" title="Delete" onClick={() => setDeleting(p)}>
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PersonForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        initial={editing ? formFromPerson(editing) : emptyForm()}
        title={editing ? 'Edit person' : 'Add person'}
        submitLabel={editing ? 'Save changes' : 'Add person'}
        busy={createMutation.isPending || updateMutation.isPending}
        error={formError}
        onSubmit={(payload) => (editing ? updateMutation.mutate({ id: editing.id, payload }) : createMutation.mutate(payload))}
      />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete person"
        message={
          deleting
            ? 'Delete ' + deleting.name + '? Their interactions, dates, facts, news, reminders, gifts and connections will be removed too. This cannot be undone.'
            : ''
        }
        confirmLabel="Delete"
      />

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <TagManager open={tagManagerOpen} onClose={() => setTagManagerOpen(false)} />
    </div>
  );
}
