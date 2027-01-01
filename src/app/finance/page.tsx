import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'

import { SignIn } from '@/components/finance/sign-in'
import { Tracker } from '@/components/finance/tracker'
import { getFinance } from '@/lib/finance'

import './finance.css'

export const metadata: Metadata = {
  title: 'Finance',
  description: null,
  alternates: { canonical: null },
  robots: { index: false, follow: false, nocache: true },
}

/** Private: shows the sign-in form until the owner signs in, and is fetched fresh every time. */
async function Finance() {
  await connection() // never prepared ahead of a visit
  const data = await getFinance()
  if (!data) return <SignIn />
  const now = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
  return <Tracker initial={data} year={Number(now.slice(0, 4))} month={Number(now.slice(5, 7))} />
}

export default function FinancePage() {
  return (
    <div className="fin">
      <Suspense fallback={<p className="fin-wait">Opening…</p>}>
        <Finance />
      </Suspense>
    </div>
  )
}
