'use client'

import { useState, type FormEvent } from 'react'

import { type Entry, MONTHS, SUBSCRIPTIONS_FROM, type Subscription, type SubscriptionInput } from '@/lib/finance-types'

import { dollars, readAmount, total } from './money'

type Props = {
  subscriptions: Subscription[]
  /** the chosen year's expenses, for the month-by-month bars */
  expenses: Entry[]
  year: number
  busy: boolean
  onSave: (input: SubscriptionInput) => Promise<boolean>
  onRemove: (subscription: Subscription) => void
}

const isSubscription = (row: Entry) => row.subscription !== null || row.tag === 'Subscriptions' || /^subscriptions?\b/i.test(row.source ?? '')

export function Subscriptions({ subscriptions, expenses, year, busy, onSave, onRemove }: Props) {
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const monthly = total(subscriptions.filter((s) => s.active))
  const spent = MONTHS.map((_, i) => total(expenses.filter((row) => row.month === i + 1 && isSubscription(row))))
  const highest = Math.max(...spent, 1)
  const tracked = year >= SUBSCRIPTIONS_FROM

  const save = async (input: SubscriptionInput) => {
    if (await onSave(input)) setEditing(null)
  }

  return (
    <section className="panel" aria-labelledby="fin-subs">
      <div className="ph">
        <h2 id="fin-subs">Monthly subscriptions</h2>
      </div>
      {tracked && (
        <div className="subtop">
          <div>
            <span className="label">Every month</span>
            <p className="big">{dollars(monthly)}</p>
          </div>
          <p className="label">
            A year <b>{dollars(Math.round(monthly * 1200) / 100)}</b>
          </p>
        </div>
      )}
      <div className="bars" role="img" aria-label={`Subscription spending in ${year}: ${spent.map((v, i) => `${MONTHS[i]} ${dollars(v)}`).join(', ')}`}>
        {spent.map((value, i) => (
          <div key={MONTHS[i]} title={`${MONTHS[i]}: ${dollars(value)}`}>
            <span>{value ? Math.round(value) : ''}</span>
            <i className={value ? undefined : 'none'} style={{ height: (value / highest) * 48 }} />
            {MONTHS[i][0]}
          </div>
        ))}
      </div>
      {tracked ? (
        <>
          <div className="group">
            {subscriptions.map((sub) =>
              editing === sub.id ? (
                <SubscriptionForm key={sub.id} subscription={sub} busy={busy} onSave={save} onCancel={() => setEditing(null)} />
              ) : (
                <div key={sub.id} className={sub.active ? 'sub' : 'sub off'}>
                  <button
                    className="sw"
                    role="switch"
                    aria-checked={sub.active}
                    aria-label={`${sub.name} is active`}
                    disabled={busy}
                    onClick={() => onSave({ ...sub, active: !sub.active })}
                  />
                  <button className="sub-main" aria-label={`Edit ${sub.name}`} onClick={() => setEditing(sub.id)}>
                    <span>
                      {sub.name}
                      <small>{sub.active ? `Day ${sub.day} of each month` : 'Paused'}</small>
                    </span>
                    {dollars(sub.amount)}
                  </button>
                  <button className="x" aria-label={`Remove ${sub.name}`} disabled={busy} onClick={() => onRemove(sub)}>
                    ×
                  </button>
                </div>
              ),
            )}
            {editing === 'new' ? (
              <SubscriptionForm busy={busy} onSave={save} onCancel={() => setEditing(null)} />
            ) : (
              <button className="new" onClick={() => setEditing('new')}>
                + Add subscription
              </button>
            )}
          </div>
          <p className="hint">Each one is added to the current month’s expenses for you. Pausing or changing a price never touches months that have passed.</p>
        </>
      ) : (
        <p className="hint">Monthly subscriptions start in {SUBSCRIPTIONS_FROM}. Switch to that year to add or change them.</p>
      )}
    </section>
  )
}

function SubscriptionForm({
  subscription,
  busy,
  onSave,
  onCancel,
}: {
  subscription?: Subscription
  busy: boolean
  onSave: (input: SubscriptionInput) => void
  onCancel: () => void
}) {
  const [problem, setProblem] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    const amount = readAmount(String(form.get('amount')))
    const billing = Number(form.get('day'))
    if (!name) return setProblem('Add a name.')
    if (amount === null || amount < 0) return setProblem('Add the monthly price, like 12.99.')
    if (!Number.isInteger(billing) || billing < 1 || billing > 31) return setProblem('The day is a number from 1 to 31.')
    onSave({ id: subscription?.id, name, amount, day: billing, active: subscription?.active ?? true })
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label>
        Name
        <input name="name" defaultValue={subscription?.name} maxLength={200} autoFocus />
      </label>
      <label>
        Price ($)
        <input name="amount" inputMode="decimal" defaultValue={subscription?.amount} />
      </label>
      <label>
        Day
        <input name="day" inputMode="numeric" defaultValue={subscription?.day ?? 1} />
      </label>
      {problem && (
        <p role="alert" className="neg">
          {problem}
        </p>
      )}
      <div>
        <button type="button" className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="solid" disabled={busy}>
          {busy ? 'Saving…' : subscription ? 'Save' : 'Add subscription'}
        </button>
      </div>
    </form>
  )
}
