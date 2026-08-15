import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2, X } from 'lucide-react';
import { api, useTags } from '../api';
import Modal from './Modal';
import { TAG_PALETTE, useTagColors } from '../tags';
import { useToast } from './Toast';

export default function TagManager({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data } = useTags();
  const colors = useTagColors();
  const toast = useToast();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['tags'] });
    qc.invalidateQueries({ queryKey: ['people'] });
  };

  const rename = useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => api.put('/api/tags/' + encodeURIComponent(from), { rename: to }),
    onSuccess: (_d, v) => {
      invalidate();
      setRenaming(null);
      toast(v.from + ' renamed to ' + v.to);
    },
  });

  const setColor = useMutation({
    mutationFn: ({ tag, color }: { tag: string; color: string | null }) =>
      api.put('/api/tags/' + encodeURIComponent(tag), { color }),
    onSuccess: () => invalidate(),
  });

  const remove = useMutation({
    mutationFn: (tag: string) => api.del('/api/tags/' + encodeURIComponent(tag)),
    onSuccess: (_d, tag) => {
      invalidate();
      toast(tag + ' removed from everyone', { type: 'info' });
    },
  });

  const tags = data?.tags ?? [];
  const counts = data?.counts ?? {};

  return (
    <Modal open={open} onClose={onClose} title="Manage tags" wide>
      {tags.length === 0 ? (
        <p className="muted">No tags yet — tag people and they'll show up here.</p>
      ) : (
        <ul className="tag-manager-list">
          {tags.map((t) => (
            <li key={t} className="tag-manager-row">
              <span className={'tag' + (colors[t] ? ' tag-colored' : '')} style={colors[t] ? { backgroundColor: colors[t] } : undefined}>
                {t}
              </span>
              <span className="muted small">({counts[t] ?? 0})</span>

              <div className="tag-color-swatches">
                {TAG_PALETTE.map((c) => (
                  <button
                    key={c}
                    className={'tag-swatch' + (colors[t] === c ? ' tag-swatch-active' : '')}
                    style={{ backgroundColor: c }}
                    title="Use this color"
                    onClick={() => setColor.mutate({ tag: t, color: colors[t] === c ? null : c })}
                  />
                ))}
              </div>

              {renaming === t ? (
                <div className="tag-rename">
                  <input
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && renameValue.trim() && rename.mutate({ from: t, to: renameValue.trim() })}
                    autoFocus
                  />
                  <button className="btn btn-small btn-primary" disabled={!renameValue.trim()} onClick={() => rename.mutate({ from: t, to: renameValue.trim() })}>
                    Save
                  </button>
                  <button className="icon-button" onClick={() => setRenaming(null)}>
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  className="icon-button"
                  title="Rename / merge"
                  onClick={() => {
                    setRenaming(t);
                    setRenameValue(t);
                  }}
                >
                  <Pencil size={14} />
                </button>
              )}
              <button className="icon-button danger" title="Remove tag everywhere" onClick={() => remove.mutate(t)}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small" style={{ marginTop: 12 }}>
        Renaming a tag renames it everywhere; typing a name that already exists merges the two tags.
      </p>
    </Modal>
  );
}
