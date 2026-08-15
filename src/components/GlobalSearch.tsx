import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import Avatar from './Avatar';
import StatusPill from './StatusPill';
import type { PersonSummary } from '../../shared/types';

const NAV_ITEMS = [
  { to: '/', label: 'Today' },
  { to: '/people', label: 'People' },
  { to: '/circles', label: 'Circles' },
  { to: '/calendar', label: 'Calendar' },
  { to: '/timeline', label: 'Timeline' },
];

export default function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (open) {
      setQ('');
      setDebounced('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebounced(q.trim()), 200);
  }, [q]);

  const { data: results } = useQuery({
    queryKey: ['globalsearch', debounced],
    queryFn: () => api.get<PersonSummary[]>('/api/people?search=' + encodeURIComponent(debounced) + '&deep=1'),
    enabled: open && debounced.length > 0,
  });

  const people = results ?? [];
  const items = useMemo(() => {
    if (!debounced) return NAV_ITEMS.map((n) => ({ ...n, kind: 'nav' as const }));
    return [
      ...people.slice(0, 8).map((p) => ({ kind: 'person' as const, id: p.id, to: '/people/' + p.id, label: p.name, person: p })),
      ...NAV_ITEMS.map((n) => ({ kind: 'nav' as const, to: n.to, label: 'Go to ' + n.label, person: null as PersonSummary | null })),
    ];
  }, [debounced, people]);

  useEffect(() => setActive(0), [debounced, items.length]);

  if (!open) return null;

  const go = (item: (typeof items)[number]) => {
    navigate(item.to);
    onClose();
  };

  return (
    <div className="global-search-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="global-search" role="dialog" aria-label="Search">
        <div className="global-search-input">
          <Search size={18} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter' && items[active]) {
                go(items[active]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Search people, companies, notes, tags…  (Esc to close)"
          />
          <kbd className="kbd">⌘K</kbd>
        </div>
        <div className="global-search-results">
          {!debounced && (
            <>
              <div className="global-search-group">Go to</div>
              {items.map((it, i) => (
                <button key={it.to} className={'global-search-item' + (i === active ? ' global-search-active' : '')} onMouseEnter={() => setActive(i)} onClick={() => go(it)}>
                  <span>{it.label}</span>
                </button>
              ))}
            </>
          )}
          {debounced && items.length === 0 && <p className="muted small global-search-empty">No matches for “{debounced}”.</p>}
          {debounced &&
            items.map((it, i) => (
              <button key={it.to + (it.kind === 'person' ? it.id : '')} className={'global-search-item' + (i === active ? ' global-search-active' : '')} onMouseEnter={() => setActive(i)} onClick={() => go(it)}>
                {it.kind === 'person' && it.person ? (
                  <>
                    <Avatar name={it.person.name} photoUrl={it.person.photoUrl} size={30} />
                    <span className="global-search-label">{it.person.name}</span>
                    <span className="muted small">{it.person.company ?? it.person.email ?? ''}</span>
                    <StatusPill status={it.person.checkinStatus} />
                  </>
                ) : (
                  <span className="global-search-label">{it.label}</span>
                )}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
