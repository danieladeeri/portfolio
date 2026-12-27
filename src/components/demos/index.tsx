'use client'

import dynamic from 'next/dynamic'
import type { ComponentType } from 'react'

type DemoProps = { caption?: string | null }

/** Holds the demo's space while its code loads, so the page doesn't jump. */
function Loading() {
  return (
    <div className="breakout demo">
      <div className="demo-stage" style={{ aspectRatio: '16 / 11' }} />
    </div>
  )
}

const load = (importer: () => Promise<{ default: ComponentType<DemoProps> }>) =>
  dynamic(importer, { ssr: false, loading: Loading })

/**
 * Every interactive demo a case study can use, by the name typed into the
 * CMS block. Each one loads only on the page that shows it.
 */
export const demos: Record<string, ComponentType<DemoProps>> = {
  'rostro-idea-to-script': load(() => import('./rostro-idea-to-script')),
  'rostro-ways-in': load(() => import('./rostro-ways-in')),
  'rostro-teleprompter': load(() => import('./rostro-teleprompter')),
  'rostro-editor': load(() => import('./rostro-editor')),
  'rostro-ai': load(() => import('./rostro-ai')),
  'rostro-export': load(() => import('./rostro-export')),
  'rostro-splash': load(() => import('./rostro-splash')),
  'rostro-build-vs-buy': load(() => import('./rostro-build-vs-buy')),
  'rostro-architecture': load(() => import('./rostro-architecture')),
  'teloa-request-flow': load(() => import('./teloa-request-flow')),
  'teloa-custom-quote': load(() => import('./teloa-custom-quote')),
  'teloa-ask': load(() => import('./teloa-ask')),
  'teloa-comments': load(() => import('./teloa-comments')),
  'teloa-architecture': load(() => import('./teloa-architecture')),
  'rostro-ops': load(() => import('./ops-alerts').then((m) => ({ default: (p: DemoProps) => <m.default {...p} project="rostro" /> }))),
  'teloa-ops': load(() => import('./ops-alerts').then((m) => ({ default: (p: DemoProps) => <m.default {...p} project="teloa" /> }))),
}

export function Demo({ name, caption }: { name: string; caption?: string | null }) {
  const Component = demos[name]
  return Component ? <Component caption={caption} /> : null
}
