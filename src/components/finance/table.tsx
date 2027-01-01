'use client'

import { useRef, useState, type KeyboardEvent } from 'react'

import { type Entry, type EntryField, type Kind, MONTHS, TAGS } from '@/lib/finance-types'

import { day, dollars, readAmount, total } from './money'

const DOTS: Record<string, string> = {
  'Rent/Mortgage': '#ff8a7a',
  Utilities: '#f29ac0',
  Groceries: '#b79cff',
  'Dining Out': '#7c8bff',
  Healthcare: '#3fc56d',
  Transportation: '#f0cf65',
  Insurance: '#f2a65a',
  Entertainment: '#c79a7b',
  Retail: 'var(--ink)',
  Gift: '#9a9a9a',
  Tithe: '#b79cff',
  Subscriptions: '#9a9a9a',
  Travel: '#f2a65a',
  Banzaar: '#c79a7b',
}

const FIELDS: EntryField[] = ['source', 'amount', 'tag', 'date']
const QUARTERS = ['All', 'Q1', 'Q2', 'Q3', 'Q4']
const LABEL: Record<EntryField, string> = { source: 'name', amount: 'amount', tag: 'tag', date: 'date' }

export type TableProps = {
  kind: Kind
  rows: Entry[]
  /** a month picked from the cards above, shown on its own */
  month: number | null
  /** the month that starts open */
  latest: number
  onClearMonth: () => void
  onAdd: (kind: Kind, month: number) => void
  onEdit: (row: Entry, field: EntryField, value: string | number | null) => void
  onRemove: (row: Entry) => void
}

export function Table({ kind, rows, month, latest, onClearMonth, onAdd, onEdit, onRemove }: TableProps) {
  const [quarter, setQuarter] = useState(Math.ceil(latest / 3))
  const [open, setOpen] = useState<Record<number, boolean>>({})
  const months = month ? [month] : quarter ? [1, 2, 3].map((i) => (quarter - 1) * 3 + i) : MONTHS.map((_, i) => i + 1)
  const openByDefault = months.includes(latest) ? latest : months[0]
  const title = kind === 'income' ? 'Income' : 'Expenses'

  return (
    <section className={`panel ${kind}`} aria-label={title}>
      <div className="ph">
        <h2>{title}</h2>
        {month ? (
          <button className="ghost" onClick={onClearMonth} aria-label={`${MONTHS[month - 1]} only. Show every month`}>
            {MONTHS[month - 1]} only <span aria-hidden>×</span>
          </button>
        ) : (
          <div className="tabs">
            {QUARTERS.map((label, i) => (
              <button key={label} aria-pressed={quarter === i} onClick={() => setQuarter(i)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {months.map((m) => {
        // dated rows first, in date order; then the rest in the order they were added
        const list = rows.filter((r) => r.month === m).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9') || a.id - b.id)
        const missing = list.filter((r) => r.amount === null).length
        const isOpen = open[m] ?? m === openByDefault
        return (
          <div className="group" key={m}>
            <button className="gh" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [m]: !isOpen })}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M1.5 3.5 5 7l3.5-3.5" />
              </svg>
              {MONTHS[m - 1]}
              <small>
                {list.length}
                {missing > 0 && ` · ${missing} without an amount`}
              </small>
              <span>{dollars(total(list))}</span>
            </button>
            {isOpen && (
              <>
                <div className="row head" aria-hidden>
                  <span>Source</span>
                  <span className="amt">Amount</span>
                  <span>Tag</span>
                  <span>Date</span>
                </div>
                {list.map((row) => (
                  <div className="row" key={row.id}>
                    {FIELDS.map((field) => (
                      <Cell key={field} row={row} field={field} onSave={(value) => onEdit(row, field, value)} />
                    ))}
                    <button className="x" aria-label={`Remove ${row.source ?? 'empty row'}`} onClick={() => onRemove(row)}>
                      ×
                    </button>
                  </div>
                ))}
                <button className="new" onClick={() => onAdd(kind, m)}>
                  + New
                </button>
              </>
            )}
          </div>
        )
      })}
    </section>
  )
}

/** Click to edit. Enter or leaving the field saves, Escape puts it back. */
function Cell({ row, field, onSave }: { row: Entry; field: EntryField; onSave: (value: string | number | null) => void }) {
  const [editing, setEditing] = useState(false)
  const done = useRef(false)
  const value = row[field]
  const className = field === 'amount' ? 'amt' : `at-${field}`

  if (!editing) {
    const start = () => {
      done.current = false
      setEditing(true)
    }
    const label = `${value === null ? 'Add' : 'Edit'} ${LABEL[field]}${row.source ? ` for ${row.source}` : ''}`
    return (
      <div className={className}>
        <button className={value === null ? 'cell empty' : 'cell'} aria-label={value === null ? label : `${label}: ${value}`} onClick={start}>
          {value !== null && <Shown row={row} field={field} />}
        </button>
      </div>
    )
  }

  const finish = (text: string | null) => {
    if (done.current) return
    done.current = true
    setEditing(false)
    if (text === null) return
    const next = field === 'amount' ? readAmount(text) : text.trim() || null
    // something typed that isn't a number leaves the amount as it was
    if (field === 'amount' && next === null && text.trim()) return
    if (next !== value) onSave(next)
  }
  const shared = {
    className: 'edit',
    autoFocus: true,
    defaultValue: value ?? '',
    'aria-label': LABEL[field],
    onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (event.key === 'Enter') finish(event.currentTarget.value)
      if (event.key === 'Escape') finish(null)
    },
  }

  return (
    <div className={className}>
      {field === 'tag' ? (
        <select {...shared} onChange={(e) => finish(e.target.value)} onBlur={(e) => finish(e.target.value)}>
          <option value="">No tag</option>
          {[...new Set([...TAGS[row.kind], ...(row.tag ? [row.tag] : [])])].map((tag) => (
            <option key={tag}>{tag}</option>
          ))}
        </select>
      ) : (
        <input
          {...shared}
          type={field === 'date' ? 'date' : 'text'}
          inputMode={field === 'amount' ? 'decimal' : undefined}
          maxLength={500}
          onBlur={(e) => finish(e.target.value)}
        />
      )}
    </div>
  )
}

function Shown({ row, field }: { row: Entry; field: EntryField }) {
  if (field === 'amount') return dollars(row.amount ?? 0)
  if (field === 'date') return day(row.date ?? '')
  if (field === 'tag')
    return (
      <span className="tag">
        {row.kind === 'expense' && <i style={{ background: DOTS[row.tag ?? ''] ?? '#9a9a9a' }} />}
        {row.tag}
      </span>
    )
  return (
    <span className="src" title={row.source ?? undefined}>
      {row.subscription !== null && (
        <svg className="auto" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" role="img" aria-label="Added from your subscriptions">
          <path d="M2 7a6 6 0 0 1 10.5-3L14 5.5M14 2v3.5h-3.5M14 9a6 6 0 0 1-10.5 3L2 10.5M2 14v-3.5h3.5" />
        </svg>
      )}
      {row.source}
    </span>
  )
}
