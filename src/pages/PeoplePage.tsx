import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { Plus, Upload, Pencil, Trash2 } from 'lucide-react'
import type { Person, PersonWithMeta } from '../../shared/types'
import { CIRCLES, CIRCLE_LABELS } from '../../shared/constants'
import { get, del } from '../api'
import Avatar from '../components/Avatar'
import StatusBadge from '../components/StatusBadge'
import CircleChip from '../components/CircleChip'
import PersonForm from '../components/PersonForm'
import ImportModal from '../components/ImportModal'
import EmptyState from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/Confirm'
import { daysAgoLabel, fullName } from '../lib/format'

export default function PeoplePage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { confirm } = useConfirm()
  const [people, setPeople] = useState<PersonWithMeta[] | null>(null)
  const [search, setSearch] = useState('')
  const [circle, setCircle] = useState('')
  const [tag, setTag] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)
  const [showImport, setShowImport] = useState(false)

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

  const allTags = useMemo(() => {
    const s = new Set<string>()
    for (const p of people ?? []) for (const t of p.tags) s.add(t)
    return [...s].sort()
  }, [people])

  const filtered = useMemo(() => {
    let list = people ?? []
    if (circle) list = list.filter((p) => p.circle === circle)
    if (tag) list = list.filter((p) => p.tags.includes(tag))
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((p) =>
        [p.first_name, p.last_name, p.company, p.email, p.job_title, p.city, p.phone, ...p.tags]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      )
    }
    return list
  }, [people, search, circle, tag])

  const columns = useMemo<ColumnDef<PersonWithMeta>[]>(
    () => [
      {
        id: 'name',
        header: 'Person',
        cell: ({ row }) => {
          const p = row.original
          return (
            <div className="person-cell">
              <Avatar first={p.first_name} last={p.last_name} photo={p.photo} />
              <div>
                <div className="p-name">{fullName(p.first_name, p.last_name)}</div>
                <div className="p-sub">{p.job_title ?? p.company ?? ''}</div>
              </div>
            </div>
          )
        },
      },
      {
        header: 'Company',
        accessorFn: (p) => p.company ?? '—',
        cell: ({ getValue }) => <span className="text-muted">{String(getValue())}</span>,
      },
      {
        id: 'circle',
        header: 'Circle',
        cell: ({ row }) => <CircleChip circle={row.original.circle} />,
      },
      {
        id: 'last_contacted',
        header: 'Last contacted',
        cell: ({ row }) => (
          <span className="nowrap text-muted">{daysAgoLabel(row.original.last_contacted)}</span>
        ),
      },
      {
        id: 'latest_news',
        header: 'Latest news',
        cell: ({ row }) => (
          <span className="text-sm text-muted" style={{ maxWidth: 240, display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {row.original.latest_news ?? '—'}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Check-in',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              className="icon-btn"
              aria-label="Edit"
              onClick={() => setEditing(row.original)}
            >
              <Pencil size={15} />
            </button>
            <button
              className="icon-btn danger"
              aria-label="Delete"
              onClick={async () => {
                const ok = await confirm({
                  title: `Delete ${fullName(row.original.first_name, row.original.last_name)}?`,
                  message: 'This removes them and everything you\'ve recorded about them. This cannot be undone.',
                  confirmLabel: 'Delete',
                  danger: true,
                })
                if (!ok) return
                try {
                  await del(`/api/people/${row.original.id}`)
                  toast('Person deleted')
                  load()
                } catch (e) {
                  toast((e as Error).message, 'error')
                }
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ),
      },
    ],
    [confirm, toast],
  )

  const table = useReactTable({
    data: filtered,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  if (!people) {
    return <h1 className="page-title">People</h1>
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">People</h1>
          <div className="page-sub">{people.length} people in your Rolodex</div>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => setShowImport(true)}>
            <Upload size={16} />
            Import
          </button>
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={16} />
            Add person
          </button>
        </div>
      </div>

      <div className="panel mb-3">
        <div className="panel-body" style={{ padding: '12px 16px' }}>
          <div className="flex gap-2 wrap" style={{ alignItems: 'center' }}>
            <input
              className="input"
              style={{ maxWidth: 300 }}
              placeholder="Search people, companies, emails…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="select" aria-label="Filter by circle" style={{ width: 150 }} value={circle} onChange={(e) => setCircle(e.target.value)}>
              <option value="">All circles</option>
              {CIRCLES.map((c) => (
                <option key={c} value={c}>
                  {CIRCLE_LABELS[c]}
                </option>
              ))}
            </select>
            <select className="select" aria-label="Filter by tag" style={{ width: 160 }} value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <span className="text-sm text-muted grow" style={{ textAlign: 'right' }}>
              {filtered.length} shown
            </span>
          </div>
        </div>
      </div>

      <div className="panel">
        {filtered.length === 0 ? (
          <EmptyState title={search || circle || tag ? 'No people match your filters' : 'No people yet'} hint={search || circle || tag ? 'Try a different search or clear the filters.' : 'Add your first person to get started.'} />
        ) : (
          <div className="table-wrap">
            <table className="people-table">
              <thead>
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((h) => (
                      <th key={h.id}>{flexRender(h.column.columnDef.header, h.getContext())}</th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} onClick={() => navigate(`/people/${row.original.id}`)}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <PersonForm
          person={null}
          onClose={() => setShowForm(false)}
          onSaved={(p) => {
            setShowForm(false)
            toast('Person added')
            navigate(`/people/${p.id}`)
          }}
        />
      )}
      {editing && (
        <PersonForm
          person={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast('Changes saved')
            load()
          }}
        />
      )}
      {showImport && <ImportModal onClose={() => setShowImport(false)} onImported={() => load()} />}
    </>
  )
}
