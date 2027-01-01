'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { addEntry, editEntry, removeEntry, removeSubscription, type Result, saveSubscription, signOut, staySignedIn } from '@/app/finance/actions'
import { type Entry, type EntryField, type Finance, type Kind, MONTHS, type NewEntry, type Subscription, type SubscriptionInput } from '@/lib/finance-types'

import { ThemeToggle } from '@/components/theme-toggle'

import { Donut, SavingsLine } from './charts'
import { dollars, total } from './money'
import { Subscriptions } from './subscriptions'
import { Table } from './table'

const KEEP_ALIVE = 30 * 60_000 // the CMS ends a session after two hours

type Notice = { text: string; undo?: () => void }

const byTag = (rows: Entry[]): [string, number][] => {
  const sums = new Map<string, Entry[]>()
  for (const row of rows) if (row.amount) sums.set(row.tag ?? 'No tag', [...(sums.get(row.tag ?? 'No tag') ?? []), row])
  return [...sums].map(([tag, list]): [string, number] => [tag, total(list)]).sort((a, b) => b[1] - a[1])
}

/** `year` and `month` are today's, worked out on the server. */
export function Tracker({ initial, year: thisYear, month: thisMonth }: { initial: Finance; year: number; month: number }) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const [year, setYear] = useState(thisYear)
  const [quarter, setQuarter] = useState(0)
  const [month, setMonth] = useState<number | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, startBusy] = useTransition()

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void staySignedIn()
    }, KEEP_ALIVE)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.undo ? 10_000 : 6_000)
    return () => clearTimeout(timer)
  }, [notice])

  /** Returns what was saved, or explains why it wasn't. */
  const settle = async <T,>(saving: Promise<Result<T>>): Promise<{ data: T } | null> => {
    const result = await saving.catch((): Result<T> => ({ ok: false, signedOut: false }))
    if (result.ok) return { data: result.data }
    if (result.signedOut) router.refresh() // shows the sign-in form
    else setNotice({ text: 'That didn’t save. Check your connection and try again.' })
    return null
  }

  const setEntries = (change: (entries: Entry[]) => Entry[]) => setData((d) => ({ ...d, entries: change(d.entries) }))

  const add = async (entry: NewEntry) => {
    const saved = await settle(addEntry(entry))
    if (saved) setEntries((list) => [...list, saved.data])
  }

  const edit = async (row: Entry, field: EntryField, value: string | number | null) => {
    const put = (next: Entry[EntryField]) => setEntries((list) => list.map((r) => (r.id === row.id ? { ...r, [field]: next } : r)))
    put(value)
    const saved = await settle(editEntry(row.id, field, value))
    put(saved ? saved.data[field] : row[field])
  }

  const remove = async (row: Entry) => {
    if (!(await settle(removeEntry(row.id)))) return
    setEntries((list) => list.filter((r) => r.id !== row.id))
    setNotice({
      text: `Removed ${row.source ?? 'an empty row'}.`,
      undo: () => {
        setNotice(null)
        void add(row)
      },
    })
  }

  const saveSub = async (input: SubscriptionInput) => {
    const saved = await settle(saveSubscription(input))
    if (saved) setData(saved.data)
    return Boolean(saved)
  }

  const removeSub = (sub: Subscription) => {
    if (!window.confirm(`Remove ${sub.name}? Months that have passed stay as they are.`)) return
    startBusy(async () => {
      const saved = await settle(removeSubscription(sub.id))
      if (saved) setData(saved.data)
    })
  }

  const rows = data.entries.filter((r) => r.year === year)
  const income = rows.filter((r) => r.kind === 'income')
  const expenses = rows.filter((r) => r.kind === 'expense')
  const inMonth = (list: Entry[], m: number) => list.filter((r) => r.month === m)
  const net = (upTo: number) => total(income.filter((r) => r.month <= upTo)) - total(expenses.filter((r) => r.month <= upTo))

  // the line stops at the current month, or later if something is already entered there
  const latest = year < thisYear ? 12 : Math.max(year === thisYear ? thisMonth : 1, ...rows.map((r) => r.month))
  const points = Array.from({ length: latest }, (_, i) => Math.round(net(i + 1) * 100) / 100)
  const years = [...new Set([...data.entries.map((r) => r.year), thisYear])].sort()
  const shown = quarter ? [1, 2, 3].map((i) => (quarter - 1) * 3 + i) : MONTHS.map((_, i) => i + 1)
  const startMonth = year === thisYear ? thisMonth : 12

  const table = (kind: Kind) => (
    <Table
      key={`${kind}-${year}`}
      kind={kind}
      rows={kind === 'income' ? income : expenses}
      month={month}
      latest={startMonth}
      onClearMonth={() => setMonth(null)}
      onAdd={(k, m) => add({ kind: k, year, month: m, source: null, amount: null, tag: null, date: null, subscription: null })}
      onEdit={edit}
      onRemove={remove}
    />
  )

  return (
    <div className="wrap">
      <header>
        <h1>Personal Finance Tracker</h1>
        <div className="right">
          <div className="tabs" role="group" aria-label="Year">
            {years.map((y) => (
              <button
                key={y}
                aria-pressed={year === y}
                onClick={() => {
                  setYear(y)
                  setMonth(null)
                  setQuarter(0)
                }}
              >
                {y}
              </button>
            ))}
          </div>
          <ThemeToggle />
          <button className="ghost" onClick={() => startBusy(() => signOut().then(() => router.refresh()))} disabled={busy}>
            Sign out
          </button>
        </div>
      </header>

      <div className="charts">
        <section className="panel" aria-label={`${year} savings`}>
          <span className="label">{year} savings</span>
          <p className="big">{dollars(points[points.length - 1])}</p>
          <div className="line">
            <SavingsLine points={points} />
          </div>
        </section>
        <section className="panel" aria-label="Income breakdown">
          <span className="label">Income breakdown</span>
          <Donut kind="income" totals={byTag(income)} />
        </section>
        <section className="panel" aria-label="Expenses breakdown">
          <span className="label">Expenses breakdown</span>
          <Donut kind="expense" totals={byTag(expenses)} />
        </section>
      </div>

      <div className="bar">
        <h2>Total savings</h2>
        <div className="tabs" role="group" aria-label="Months shown">
          {['All months', 'Q1', 'Q2', 'Q3', 'Q4'].map((label, i) => (
            <button key={label} aria-pressed={quarter === i} onClick={() => setQuarter(i)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="months">
        {shown.map((m) => {
          const earned = total(inMonth(income, m))
          const spent = total(inMonth(expenses, m))
          const left = Math.round((earned - spent) * 100) / 100
          return (
            <button key={m} className="month" aria-pressed={month === m} onClick={() => setMonth(month === m ? null : m)}>
              <span className="name">
                {MONTHS[m - 1]} <small>{inMonth(rows, m).length || ''}</small>
              </span>
              <span>
                Income <b>{dollars(earned)}</b>
              </span>
              <span>
                Expenses <b>{dollars(spent)}</b>
              </span>
              <span className="net">
                Net <b className={left > 0 ? 'pos' : left < 0 ? 'neg' : 'zero'}>{dollars(left)}</b>
              </span>
            </button>
          )
        })}
      </div>

      <div className="cols">
        <div className="stack">
          {table('income')}
          <Subscriptions
            subscriptions={data.subscriptions}
            expenses={expenses}
            year={year}
            busy={busy}
            onSave={(input) =>
              new Promise((resolve) => {
                startBusy(async () => resolve(await saveSub(input)))
              })
            }
            onRemove={removeSub}
          />
        </div>
        {table('expense')}
      </div>

      <div className="notice" role="status" data-open={notice ? '' : undefined}>
        {notice?.text}
        {notice?.undo && <button onClick={notice.undo}>Undo</button>}
      </div>
    </div>
  )
}
