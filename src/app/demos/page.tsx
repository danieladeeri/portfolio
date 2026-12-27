import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { Demo, demos } from '@/components/demos'

export const metadata = { title: 'Demos', robots: { index: false, follow: false } }

type Search = Promise<{ d?: string }>

/** Local-only page for checking the case-study demos one at a time. Not served in production. */
export default function DemosPage({ searchParams }: { searchParams: Search }) {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <main className="column pt-[120px] pb-40">
      <ul className="t-14 mb-10 flex flex-wrap gap-2">
        {Object.keys(demos).map((name) => (
          <li key={name}>
            <a href={`/demos?d=${name}`} className="rounded-full bg-surface px-3 py-1.5 hover:bg-surface-hover">
              {name}
            </a>
          </li>
        ))}
      </ul>
      <Suspense fallback={null}>
        <Selected searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

/** The demo named in ?d=, or every demo. Reads the query, so it streams in under Suspense. */
async function Selected({ searchParams }: { searchParams: Search }) {
  const { d } = await searchParams
  const names = d ? [d] : Object.keys(demos)
  return (
    <div className="flex flex-col gap-24">
      {names.map((name) => (
        <section key={name}>
          <h2 className="t-18 mb-4 text-muted">{name}</h2>
          <Demo name={name} />
        </section>
      ))}
    </div>
  )
}
