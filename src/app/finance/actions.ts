'use server'

import { closeSession, cms, extendSession, getFinance, openSession, SignedOut, toEntry } from '@/lib/finance'
import type { Entry, EntryField, Finance, NewEntry, SubscriptionInput } from '@/lib/finance-types'

/**
 * Every action goes to the CMS with the visitor's own sign-in, which the CMS
 * checks each time. Calling one without being signed in does nothing.
 */

export type Result<T> = { ok: true; data: T } | { ok: false; signedOut: boolean }

const attempt = async <T>(run: () => Promise<T>): Promise<Result<T>> => {
  try {
    return { ok: true, data: await run() }
  } catch (error) {
    if (error instanceof SignedOut) return { ok: false, signedOut: true }
    console.error('[finance]', error)
    return { ok: false, signedOut: false }
  }
}

const isId = (id: unknown): id is number => Number.isInteger(id) && (id as number) > 0
const requireId = (id: unknown) => {
  if (!isId(id)) throw new Error('Not a valid id')
  return id
}

const clean = (field: EntryField, value: unknown): string | number | null => {
  if (value === null || value === '') return null
  if (field === 'amount') {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Not a number')
    return value
  }
  if (typeof value !== 'string') throw new Error('Not text')
  if (field === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Not a date')
  return value.trim().slice(0, 500) || null
}

export async function signIn(_previous: string, form: FormData): Promise<string> {
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!email || !password) return 'Enter your email and password.'
  const result = await openSession(email, password)
  if (result === 'wrong') return 'That email and password don’t match.'
  if (result === 'locked') return 'Too many wrong tries. Wait ten minutes, then try again.'
  if (result === 'failed') return 'The CMS didn’t answer. Try again in a moment.'
  return ''
}

export async function signOut(): Promise<void> {
  await closeSession()
}

export async function staySignedIn(): Promise<Result<null>> {
  return attempt(async () => {
    await extendSession()
    return null
  })
}

export async function addEntry(entry: NewEntry): Promise<Result<Entry>> {
  return attempt(async () => {
    const { kind, year, month, subscription } = entry
    if ((kind !== 'income' && kind !== 'expense') || !Number.isInteger(year) || !Number.isInteger(month)) throw new Error('Not a valid row')
    const body = {
      kind,
      year,
      month,
      subscription: isId(subscription) ? subscription : null,
      source: clean('source', entry.source),
      amount: clean('amount', entry.amount),
      tag: clean('tag', entry.tag),
      date: clean('date', entry.date),
    }
    const { doc } = await cms<{ doc: Entry }>('finance-entries?depth=0', { method: 'POST', body })
    return toEntry(doc)
  })
}

export async function editEntry(id: number, field: EntryField, value: string | number | null): Promise<Result<Entry>> {
  return attempt(async () => {
    if (!['source', 'amount', 'tag', 'date'].includes(field)) throw new Error('Not a valid field')
    const { doc } = await cms<{ doc: Entry }>(`finance-entries/${requireId(id)}?depth=0`, { method: 'PATCH', body: { [field]: clean(field, value) } })
    return toEntry(doc)
  })
}

export async function removeEntry(id: number): Promise<Result<null>> {
  return attempt(async () => {
    await cms(`finance-entries/${requireId(id)}?depth=0`, { method: 'DELETE' })
    return null
  })
}

const reload = async (): Promise<Finance> => {
  const data = await getFinance()
  if (!data) throw new SignedOut()
  return data
}

export async function saveSubscription({ id, name, amount, day, active }: SubscriptionInput): Promise<Result<Finance>> {
  return attempt(async () => {
    await cms('finance-subscriptions/save', { method: 'POST', body: { id, name, amount, day, active } })
    return reload()
  })
}

export async function removeSubscription(id: number): Promise<Result<Finance>> {
  return attempt(async () => {
    await cms('finance-subscriptions/remove', { method: 'POST', body: { id: requireId(id) } })
    return reload()
  })
}
