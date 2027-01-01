import { cookies } from 'next/headers'

import type { Entry, Finance, Subscription } from './finance-types'

/**
 * Private data for the finance tracker (src/app/finance, served at finance.<domain>). Server only: it holds the sign-in token.
 *
 * There is no separate password or key. The owner signs in with their CMS
 * account, and every read and write is sent to the CMS with that sign-in, so
 * the CMS decides what is allowed. Nothing is cached.
 */

const CMS_URL = (process.env.CMS_URL || 'http://localhost:3001').replace(/\/$/, '')
const COOKIE = 'finance_session'
const PATH = '/'

export class SignedOut extends Error {}

export async function cms<T>(path: string, { token, method = 'GET', body }: { token?: string; method?: string; body?: unknown } = {}): Promise<T> {
  const session = token ?? (await cookies()).get(COOKIE)?.value
  if (!session) throw new SignedOut()
  const res = await fetch(`${CMS_URL}/api/${path}`, {
    method,
    headers: { Authorization: `JWT ${session}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  })
  if (res.status === 401 || res.status === 403) throw new SignedOut()
  if (!res.ok) throw new Error(`CMS answered ${res.status} for ${path.split('?')[0]}`)
  return (await res.json()) as T
}

/** Exchanges the CMS email and password for a session, kept in a cookie page scripts can't read. */
export async function openSession(email: string, password: string): Promise<'ok' | 'wrong' | 'locked' | 'failed'> {
  try {
    const res = await fetch(`${CMS_URL}/api/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    const data = (await res.json().catch(() => ({}))) as { token?: string; exp?: number; errors?: { name?: string; message?: string }[] }
    if (res.ok && data.token && data.exp) {
      await keep(data.token, data.exp)
      return 'ok'
    }
    if (data.errors?.some((e) => /lock/i.test(`${e.name} ${e.message}`))) return 'locked'
    return res.status === 401 || res.status === 400 || res.status === 403 ? 'wrong' : 'failed'
  } catch {
    return 'failed'
  }
}

async function keep(token: string, exp: number) {
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: PATH,
    expires: new Date(exp * 1000),
  })
}

/** The CMS signs people out after two hours; this starts the two hours again. */
export async function extendSession() {
  const { refreshedToken, exp } = await cms<{ refreshedToken: string; exp: number }>('users/refresh-token', { method: 'POST' })
  await keep(refreshedToken, exp)
}

export async function closeSession() {
  await cms('users/logout', { method: 'POST' }).catch(() => undefined) // ends it in the CMS too
  ;(await cookies()).delete({ name: COOKIE, path: PATH })
}

/** Everything on the page, or null when nobody is signed in. */
export async function getFinance(): Promise<Finance | null> {
  try {
    // adds this month's subscriptions if they aren't in yet; the page still opens if that fails
    await cms('finance-subscriptions/sync', { method: 'POST' }).catch((error) => {
      if (error instanceof SignedOut) throw error
      console.error('[finance] adding subscriptions failed:', error)
    })
    const [entries, subscriptions] = await Promise.all([
      cms<{ docs: Entry[] }>('finance-entries?depth=0&limit=0&sort=id'),
      cms<{ docs: Subscription[] }>('finance-subscriptions?depth=0&limit=0&sort=day'),
    ])
    return { entries: entries.docs.map(toEntry), subscriptions: subscriptions.docs.map(toSubscription) }
  } catch (error) {
    if (error instanceof SignedOut) return null
    throw error
  }
}

/** Only the fields the page needs; the CMS leaves empty ones out. */
export const toEntry = (d: Entry): Entry => ({
  id: d.id,
  kind: d.kind,
  source: d.source || null,
  amount: d.amount ?? null,
  tag: d.tag || null,
  date: d.date || null,
  year: d.year,
  month: d.month,
  subscription: d.subscription ?? null,
})

const toSubscription = (d: Subscription): Subscription => ({ id: d.id, name: d.name, amount: d.amount, day: d.day, active: Boolean(d.active) })
