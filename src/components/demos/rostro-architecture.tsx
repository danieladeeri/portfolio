'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

import { geist, geistMono } from './fonts'
import { BorderBeam, C, Icon, ThinkingOrb, useCountUp, type IconName } from './rostro-ui'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'

/*
 * How a script gets made: one tap on "Generate script" followed through Rostro's
 * stack in the order the server runs it, then what never leaves the phone, the daily
 * trends job and a RevenueCat renewal. Names, costs, limits and schedules match the
 * app. The two social data suppliers stay unnamed, as on Rostro's own pages.
 */

/* ---------------- canvas geometry (px on the 1200×720 canvas) ---------------- */

const W = 1200
const H = 720
type XY = readonly [number, number]
type Rect = { x: number; y: number; w: number; h: number }
const pct = (x: number, y: number): Point => ({ x: Math.round((x / W) * 1000) / 10, y: Math.round((y / H) * 1000) / 10 })

const PHONE: Rect = { x: 24, y: 56, w: 400, h: 452 }
const SUPA: Rect = { x: 464, y: 56, w: 380, h: 452 }
const SOCIAL: Rect = { x: 884, y: 56, w: 292, h: 206 }
const OR: Rect = { x: 884, y: 278, w: 292, h: 230 }
const PH: Rect = { x: 24, y: 528, w: 400, h: 168 }
const WEB: Rect = { x: 464, y: 528, w: 380, h: 168 }
const RC: Rect = { x: 884, y: 528, w: 292, h: 168 }
// inside the cards (still canvas px)
const LIST: Rect = { x: 40, y: 100, w: 156, h: 392 }
const MINI: Rect = { x: 212, y: 100, w: 196, h: 392 }
const EDGE: Rect = { x: 476, y: 100, w: 356, h: 256 }
const PG: Rect = { x: 476, y: 366, w: 356, h: 130 }
const BUTTON: XY = [310, 440]
const ROW_TOP = 60
const ROW_STEP = 28
const rowY = (i: number) => EDGE.y + ROW_TOP + i * ROW_STEP + 13

const ink = 'var(--color-ink)'
const muted = 'var(--color-muted)'
const faint = 'var(--color-faint)'
const line = 'var(--color-line)'
const LIME = '#DCFB6E'
const ON_LIME = '#0B0B0B'
const sans = geist.style.fontFamily
const mono = geistMono.style.fontFamily

const STYLES = `
.rarch { --lime-ink: #DCFB6E; --lime-soft: color-mix(in srgb, #DCFB6E 16%, transparent); --lime-wash: color-mix(in srgb, #DCFB6E 9%, transparent); }
:root[data-theme="light"] .rarch { --lime-ink: #5F7C00; --lime-soft: color-mix(in srgb, #8DB000 18%, transparent); --lime-wash: color-mix(in srgb, #A8CC12 14%, transparent); }
@keyframes rarch-flow { to { stroke-dashoffset: -16; } }
@keyframes rarch-spin { to { rotate: 360deg; } }
@keyframes rarch-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.rarch-flow { animation: rarch-flow 0.9s linear infinite; }
.rarch-spin { animation: rarch-spin 0.9s linear infinite; }
.rarch-pulse { animation: rarch-pulse 1.1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .rarch-flow, .rarch-spin, .rarch-pulse { animation: none; } }
`

/* ---------------- the script ---------------- */

type Lit = 'phone' | 'supa' | 'edge' | 'pg' | 'social' | 'or' | 'ph' | 'web' | 'rc' | 'gs' | 'pg_cron' | 'daily' | 'webhook' | Wire
type Wire = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
/** A generate-script stage: when it starts working and when it's done (s into the step). Null: not reached. */
type Row = { on: number; done?: number } | null
type Pkt = { key: string; label: string; pts: readonly XY[]; dur: number; delay?: number }
type EventId = 'app_opened' | 'idea_opened' | 'script_generated' | 'get_app_clicked'
type Screen = 'setup' | 'writing' | 'script'

type State = {
  id: string
  flow: string
  clock: string | null
  phone: Screen
  phoneAt: number
  /** Generating view's four lines ticked off. */
  ticks: number
  rows: readonly Row[]
  gemma: { on: number; done: number } | null
  /** When the two supplier boxes light up (s), or null. */
  suppliers: number | null
  lit: readonly Lit[]
  packets: readonly Pkt[]
  ledger: readonly ('spend' | 'reset')[]
  ledgerAt: number
  balance: number
  balanceAt: number
  flash: { table: 'scripts' | 'trend_sets'; at: number } | null
  events: readonly EventId[]
  eventsAt: number
  renewal: number | null
  device: boolean
}

const D: Row = { on: 0, done: 0 }
const rows = (done: number, last: Row = null, more: Row = null): Row[] =>
  Array.from({ length: 6 }, (_, i) => (i < done ? D : i === done ? last : i === done + 1 ? more : null))
const ALL_DONE = rows(6)
const EVENTS_START: readonly EventId[] = ['idea_opened', 'app_opened']
const EVENTS_SCRIPT: readonly EventId[] = ['script_generated', 'idea_opened', 'app_opened']
const EVENTS_WEB: readonly EventId[] = ['get_app_clicked', 'script_generated', 'idea_opened']

const START: State = {
  id: 'overview',
  flow: 'Overview',
  clock: null,
  phone: 'setup',
  phoneAt: 0,
  ticks: 0,
  rows: rows(0),
  gemma: null,
  suppliers: null,
  lit: [],
  packets: [],
  ledger: [],
  ledgerAt: 0,
  balance: 62,
  balanceAt: 0,
  flash: null,
  events: EVENTS_START,
  eventsAt: 0,
  renewal: null,
  device: false,
}

const rev = (pts: readonly XY[]) => [...pts].reverse()
const TO_SOCIAL: readonly XY[] = [[812, rowY(2)], [832, rowY(2)], [884, 180], [1030, 117]]
const TO_OR: readonly XY[] = [[812, rowY(3)], [832, rowY(3)], [884, 344], [960, 344]]
const TO_EDGE: readonly XY[] = [BUTTON, [412, BUTTON[1]], [444, BUTTON[1]], [444, rowY(0)], [476, rowY(0)], [494, rowY(0)]]

const after = (s: State, patch: Partial<State>): State => ({ ...s, packets: [], flash: null, ...patch })

const S_TAP = after(START, {
  id: 'tap',
  flow: 'generate-script',
  phone: 'writing',
  phoneAt: 0.25,
  rows: rows(0, { on: 1.1 }),
  lit: ['phone', 'A', 'supa', 'edge', 'gs'],
  packets: [{ key: 'tap', label: 'idea · 60 s · Casual', pts: TO_EDGE, dur: 1.1 }],
})
const S_CHECKS = after(S_TAP, { id: 'checks', phoneAt: 0, ticks: 1, rows: rows(0, { on: 0, done: 0.4 }, { on: 0.4, done: 1.1 }), lit: ['supa', 'edge', 'gs'] })
const S_RESEARCH = after(S_CHECKS, {
  id: 'research',
  ticks: 2,
  rows: rows(2, { on: 0, done: 1.85 }),
  suppliers: 0.95,
  lit: ['supa', 'edge', 'gs', 'B', 'social'],
  packets: [
    { key: 'out', label: 'spoken words + web', pts: TO_SOCIAL, dur: 0.8, delay: 0.15 },
    { key: 'back', label: 'facts', pts: rev(TO_SOCIAL), dur: 0.8, delay: 1.05 },
  ],
})
const S_MODEL = after(S_RESEARCH, {
  id: 'model',
  ticks: 3,
  rows: rows(3, { on: 0, done: 1.95 }),
  suppliers: null,
  gemma: { on: 0.95, done: 1.15 },
  lit: ['supa', 'edge', 'gs', 'C', 'or'],
  packets: [
    { key: 'out', label: 'prompt', pts: TO_OR, dur: 0.8, delay: 0.15 },
    { key: 'back', label: 'script JSON', pts: rev(TO_OR), dur: 0.8, delay: 1.15 },
  ],
})
const S_LENGTH = after(S_MODEL, { id: 'length', gemma: null, rows: rows(4, { on: 0.2, done: 1.3 }), lit: ['supa', 'edge', 'gs'] })
const S_SAVE = after(S_LENGTH, {
  id: 'save',
  ticks: 4,
  rows: rows(5, { on: 0, done: 0.9 }),
  lit: ['supa', 'edge', 'gs', 'pg'],
  packets: [{ key: 'spend', label: '−2 credits', pts: [[720, rowY(5)], [720, 350], [600, 450]], dur: 0.75, delay: 0.15 }],
  ledger: ['spend'],
  ledgerAt: 0.9,
  balance: 60,
  balanceAt: 0.9,
  flash: { table: 'scripts', at: 0.9 },
})
const S_BACK = after(S_SAVE, {
  id: 'back',
  phone: 'script',
  phoneAt: 1.25,
  rows: ALL_DONE,
  ledgerAt: 0,
  balanceAt: 0,
  lit: ['phone', 'A', 'supa', 'edge', 'gs'],
  packets: [{ key: 'back', label: 'script · balance 60', pts: [...rev(TO_EDGE).slice(0, 5), [330, 330]], dur: 1.25 }],
})
const S_DEVICE = after(S_BACK, { id: 'device', flow: 'Stays on the phone', phoneAt: 0, lit: ['phone'], device: true })
const S_CRON = after(S_DEVICE, {
  id: 'cron',
  flow: 'daily-trends',
  clock: '06:00 UTC',
  device: false,
  suppliers: 1.2,
  lit: ['supa', 'pg_cron', 'daily', 'D', 'social', 'pg'],
  packets: [
    { key: 'cron', label: 'pg_cron', pts: [[803, 78], [778, 120]], dur: 0.45 },
    { key: 'search', label: '6 searches', pts: [[822, 120], [884, 117], [1030, 117]], dur: 0.7, delay: 0.5 },
    { key: 'set', label: 'trend set', pts: [[1030, 117], [884, 117], [822, 120], [784, 140], [784, 382]], dur: 1.2, delay: 1.5 },
  ],
  flash: { table: 'trend_sets', at: 2.7 },
})
const S_BILLING = after(S_CRON, {
  id: 'billing',
  flow: 'revenuecat-webhook',
  clock: null,
  suppliers: null,
  lit: ['rc', 'E', 'supa', 'webhook', 'pg'],
  renewal: 0.55,
  packets: [
    { key: 'store', label: 'RENEWAL', pts: [[935, 576], [1000, 610]], dur: 0.5, delay: 0.1 },
    { key: 'hook', label: 'webhook', pts: [[1000, 610], [884, 610], [864, 610], [856, 602], [856, 344], [848, 336], [760, 336]], dur: 1.0, delay: 0.65 },
    { key: 'ledger', label: '+40 monthly', pts: [[760, 336], [700, 380], [600, 472]], dur: 0.7, delay: 1.7 },
  ],
  ledger: ['spend', 'reset'],
  ledgerAt: 2.4,
  balance: 100,
  balanceAt: 2.4,
})
const S_ANALYTICS = after(S_BILLING, {
  id: 'analytics',
  flow: 'PostHog',
  renewal: 0,
  ledgerAt: 0,
  balanceAt: 0,
  lit: ['phone', 'F', 'ph'],
  packets: [{ key: 'event', label: 'script_generated', pts: [[310, 470], [310, 528], [310, 580]], dur: 0.8, delay: 0.1 }],
  events: EVENTS_SCRIPT,
  eventsAt: 0.9,
})
const S_WEB = after(S_ANALYTICS, {
  id: 'web',
  flow: 'Website',
  lit: ['web', 'G', 'ph'],
  packets: [{ key: 'event', label: 'get_app_clicked', pts: [[560, 606], [464, 606], [424, 606], [300, 580]], dur: 0.85, delay: 0.1 }],
  events: EVENTS_WEB,
  eventsAt: 0.95,
})

const AT_BUTTON = pct(BUTTON[0], BUTTON[1])
/**
 * No zoom on desktop (scale 1), but a point for the phone's follow camera, which shows only
 * ~560 of the 1200 px at a time and centres on `at` (it would otherwise sit on the last cursor).
 */
const LOOK = (x: number, y: number) => ({ scale: 1, at: pct(x, y) })

const STEPS: DemoStep<State>[] = [
  { label: 'The app talks to Supabase; only the server holds the AI and data keys, so every credit is metered there.', state: START, cursor: AT_BUTTON, zoom: LOOK(444, 300), hold: 3000 },
  { label: 'Tapping Generate script sends the idea, 60 s and Casual to generate-script, with a new request id.', state: S_TAP, cursor: AT_BUTTON, click: true, zoom: LOOK(410, 300), hold: 2000 },
  { label: 'It checks the token, the input (with Zod) and the balance first: under 2 credits, no AI call is made.', state: S_CHECKS, cursor: null, zoom: { scale: 1.6, at: { x: 54.5, y: 34 } }, phone: pct(654, 280), hold: 2400 },
  { label: 'It reads the trend video’s spoken words, and searches the web when the script needs facts.', state: S_RESEARCH, cursor: null, zoom: { scale: 1.45, at: { x: 65, y: 35 } }, phone: pct(900, 200), hold: 2400 },
  { label: 'The prompt goes through OpenRouter to Gemma 4 31B; a bad answer gets one retry on DeepSeek V4.1 Flash.', state: S_MODEL, cursor: null, zoom: { scale: 1.45, at: { x: 65, y: 42 } }, phone: pct(900, 393), hold: 2600 },
  { label: '148 spoken words against a 150 target sits inside 80–125%, so no length fix; the language check passes.', state: S_LENGTH, cursor: null, zoom: { scale: 2, at: pct(654, rowY(4)) }, hold: 2800 },
  { label: 'save_generated_script spends 2 credits and saves the script in one transaction; a failure charges nothing.', state: S_SAVE, cursor: null, zoom: { scale: 1.9, at: pct(640, 430) }, hold: 2800 },
  { label: 'The script and the new balance, 60, come back. A resent request id gets the same script, never a new charge.', state: S_BACK, cursor: null, zoom: { scale: 1.8, at: pct(310, 300) }, hold: 2800 },
  { label: 'Videos, takes, captions and edits never reach the server: the editor, Whisper and speech run on the phone.', state: S_DEVICE, cursor: null, zoom: { scale: 1.45, at: pct(224, 282) }, hold: 3200 },
  { label: 'From 06:00 UTC, pg_cron runs daily-trends for niches viewed this week, so the first visit doesn’t wait.', state: S_CRON, cursor: null, zoom: { scale: 1, at: { x: 50, y: 50 } }, hold: 3400 },
  { label: 'A renewal reaches RevenueCat, whose webhook resets monthly credits to 100. The app never writes a balance.', state: S_BILLING, cursor: null, zoom: { scale: 1.4, at: pct(940, 500) }, hold: 3400 },
  { label: 'The app sends PostHog labels and counts only, like script_generated with its length; never the script.', state: S_ANALYTICS, cursor: null, zoom: { scale: 1.4, at: { x: 36, y: 64 } }, phone: pct(224, 560), hold: 2800 },
  { label: 'The website is its own static Next.js export on DigitalOcean App Platform, with no link to the app’s data.', state: S_WEB, cursor: null, zoom: { scale: 1.4, at: { x: 36, y: 64 } }, phone: pct(600, 600), hold: 3400 },
]

const step = (id: string) => Math.max(0, STEPS.findIndex((s) => s.state.id === id))

/* ---------------- timing hooks ---------------- */

/** How many of `marks` (s into the step) have passed. Marks at 0 count at once; Reduce Motion: all of them. */
function useMarks(key: string, marks: readonly number[]): number {
  const reduce = useReducedMotion()
  const sig = marks.join(',')
  const initial = marks.filter((m) => m <= 0).length
  const [s, setS] = useState({ key, n: initial })
  if (s.key !== key) setS({ key, n: initial })
  useEffect(() => {
    if (reduce) return
    const ms = sig ? sig.split(',').map(Number) : []
    const timers = ms.map((m, i) => (m > 0 ? setTimeout(() => setS((p) => (p.key === key ? { key, n: Math.max(p.n, i + 1) } : p)), m * 1000) : 0))
    return () => timers.forEach((t) => t && clearTimeout(t))
  }, [key, sig, reduce])
  if (reduce) return marks.length
  return s.key === key ? s.n : initial
}

/** `value`, but only `at` seconds after the step starts; until then whatever showed before. */
function useLater<T>(value: T, at: number, key: string): T {
  const reduce = useReducedMotion()
  const [s, setS] = useState({ key, prev: value, next: value, ready: true })
  if (s.key !== key) setS({ key, prev: s.ready ? s.next : s.prev, next: value, ready: reduce || at <= 0 })
  useEffect(() => {
    if (s.ready) return
    const t = setTimeout(() => setS((p) => (p.key === key ? { ...p, ready: true } : p)), at * 1000)
    return () => clearTimeout(t)
  }, [key, at, s.ready])
  return s.ready ? s.next : s.prev
}

/** A lime wash that fades out after `delay`, marking a row that just arrived. */
function Fresh({ delay }: { delay: number }) {
  return (
    <motion.span
      aria-hidden="true"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 1.4, delay: delay + 0.4 }}
      style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', background: 'var(--lime-soft)', pointerEvents: 'none' }}
    />
  )
}

/* ---------------- small parts ---------------- */

const has = (state: State, id: Lit) => state.lit.includes(id)
const LIT_SHADOW = 'inset 0 0 0 1.5px var(--lime-ink), 0 0 0 4px var(--lime-soft), 0 18px 40px -30px rgba(0,0,0,.5)'
const IDLE_SHADOW = `inset 0 0 0 1px ${line}, 0 18px 40px -30px rgba(0,0,0,.5)`

function Card({ r, lit, dim, label, onClick, children }: { r: Rect; lit: boolean; dim?: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 18, background: 'var(--color-card)', boxShadow: lit ? LIT_SHADOW : IDLE_SHADOW, opacity: dim ? 0.3 : 1, transition: 'box-shadow .45s ease, opacity .5s ease' }}>
      <button type="button" aria-label={label} onClick={onClick} style={{ position: 'absolute', inset: 0, borderRadius: 18, border: 0, padding: 0, margin: 0, background: 'transparent', cursor: 'pointer' }} />
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{children}</div>
    </div>
  )
}

function Head({ title, children, top = 12 }: { title: string; children?: ReactNode; top?: number }) {
  return (
    <div style={{ position: 'absolute', left: 16, right: 16, top, height: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 13.5, fontWeight: 600, color: ink, whiteSpace: 'nowrap' }}>{title}</span>
      {children}
    </div>
  )
}

function Chip({ children, on, code, style }: { children: ReactNode; on?: boolean; code?: boolean; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        height: 22,
        padding: '0 8px',
        borderRadius: 999,
        whiteSpace: 'nowrap',
        fontFamily: code ? mono : sans,
        fontSize: code ? 10.5 : 11,
        fontWeight: on ? 600 : 500,
        background: on ? LIME : 'var(--color-surface-hover)',
        color: on ? ON_LIME : muted,
        transition: 'background .35s ease, color .35s ease',
        ...style,
      }}
    >
      {children}
    </span>
  )
}

function Check({ size = 14, on = true }: { size?: number; on?: boolean }) {
  return (
    <span style={{ width: size, height: size, borderRadius: 999, flex: 'none', display: 'grid', placeItems: 'center', background: on ? LIME : 'var(--color-surface-hover)' }}>
      {on ? <Icon name="check" size={size - 4} color={ON_LIME} /> : null}
    </span>
  )
}

/* ---------------- the phone ---------------- */

const SETUP = {
  title: 'New script',
  basedOn: 'Based on',
  idea: 'What a barista orders on their day off',
  growth: '+140% this week',
  length: 'Length',
  lengths: ['30 s', '60 s', '90 s', '3 min'],
  words: 'About 150 words',
  tone: 'Tone',
  tones: ['Casual', 'Educational', 'Funny'],
  generate: 'Generate script',
  cost: '✦ 2 credits',
  balance: 'You have 62 credits',
}
const WRITING = {
  title: 'Writing your script',
  steps: ['Reading the trend', 'Writing the hook', 'Building the body', 'Adding the caption and hashtags'],
  note: "About 10 seconds. If it fails, you won't be charged.",
  cancel: 'Cancel',
}
const SCRIPT = {
  title: 'Script',
  tags: ['60 s', '148 words', 'Casual', 'English'],
  hook: 'I asked my baristas what they order on their day off. Nobody said latte.',
  body: [
    { time: '0:03', line: 'First up, Maya, six years on bar. Her order is a plain double espresso, no sugar.' },
    { time: '0:17', line: 'Jo goes for a cortado. Half espresso, half warm milk, small enough to finish while it’s hot.' },
  ],
  regenerate: 'Regenerate',
  continue: 'Continue to teleprompter',
}

function SmallChip({ text, selected }: { text: string; selected?: boolean }) {
  return (
    <span style={{ height: 22, padding: '0 8px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', fontSize: 10.5, fontWeight: 500, whiteSpace: 'nowrap', background: selected ? C.lime : C.raised, color: selected ? C.onLime : C.text }}>
      {text}
    </span>
  )
}

function SetupScreen({ api }: { api: DemoApi }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 14, top: 28, fontSize: 14, fontWeight: 600 }}>{SETUP.title}</div>
      <div style={{ position: 'absolute', left: 14, top: 56, fontSize: 10, color: C.text2 }}>{SETUP.basedOn}</div>
      <div style={{ position: 'absolute', left: 12, top: 70, width: 172, height: 50, borderRadius: 14, background: C.surface }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/demos/rostro/idea-cafe.webp" alt="" width={21} height={36} style={{ position: 'absolute', left: 8, top: 7, width: 21, height: 36, borderRadius: 4, objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: 37, top: 7, right: 8, fontSize: 10.5, lineHeight: '13px', fontWeight: 500 }}>{SETUP.idea}</div>
        <div style={{ position: 'absolute', left: 37, top: 34, fontSize: 9.5, color: C.lime }}>{SETUP.growth}</div>
      </div>
      <div style={{ position: 'absolute', left: 14, top: 132, fontSize: 10, color: C.text2 }}>{SETUP.length}</div>
      <div style={{ position: 'absolute', left: 12, top: 146, display: 'flex', gap: 5 }}>
        {SETUP.lengths.map((l) => (
          <SmallChip key={l} text={l} selected={l === '60 s'} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 14, top: 173, fontSize: 9.5, color: C.text2 }}>{SETUP.words}</div>
      <div style={{ position: 'absolute', left: 14, top: 196, fontSize: 10, color: C.text2 }}>{SETUP.tone}</div>
      <div style={{ position: 'absolute', left: 12, top: 210, display: 'flex', gap: 5 }}>
        {SETUP.tones.map((t) => (
          <SmallChip key={t} text={t} selected={t === 'Casual'} />
        ))}
      </div>
      <button
        type="button"
        aria-label="Generate script"
        onClick={() => api.go(step('tap'))}
        style={{ position: 'absolute', left: 12, top: 320, width: 172, height: 40, borderRadius: 999, border: 0, padding: 0, background: C.lime, color: C.onLime, cursor: 'pointer', pointerEvents: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: sans }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, lineHeight: '14px' }}>{SETUP.generate}</span>
        <span style={{ fontSize: 9, lineHeight: '11px', opacity: 0.7 }}>{SETUP.cost}</span>
      </button>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 364, textAlign: 'center', fontSize: 9.5, color: C.text2 }}>{SETUP.balance}</div>
    </>
  )
}

function WritingScreen({ ticks }: { ticks: number }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 72, top: 70 }}>
        <ThinkingOrb size={52} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 136, textAlign: 'center', fontSize: 13, fontWeight: 600 }}>{WRITING.title}</div>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 156, textAlign: 'center', fontSize: 10, lineHeight: '13px', color: C.text2 }}>{SETUP.idea}</div>
      <div style={{ position: 'absolute', left: 18, top: 196, display: 'grid', gap: 9 }}>
        {WRITING.steps.map((s, i) => {
          const done = i < ticks
          const now = i === ticks
          return (
            <div key={s} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, maxWidth: 160, fontSize: 10.5, lineHeight: '14px', color: done ? C.text : now ? C.text : C.text3, transition: 'color .3s' }}>
              {done ? (
                <span style={{ width: 14, height: 14, flex: 'none', borderRadius: 99, background: C.lime, display: 'grid', placeItems: 'center' }}>
                  <Icon name="check" size={10} color={C.onLime} />
                </span>
              ) : (
                <span className={now ? 'rarch-spin' : undefined} style={{ width: 14, height: 14, flex: 'none', borderRadius: 99, boxSizing: 'border-box', border: `2px solid ${C.raised}`, borderTopColor: now ? C.lime : C.raised }} />
              )}
              {s}
            </div>
          )
        })}
      </div>
      <div style={{ position: 'absolute', left: 22, right: 22, top: 312, textAlign: 'center', fontSize: 9.5, lineHeight: '13px', color: C.text2 }}>{WRITING.note}</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 352, textAlign: 'center', fontSize: 11, fontWeight: 500 }}>{WRITING.cancel}</div>
    </>
  )
}

function ScriptScreen() {
  return (
    <>
      <div style={{ position: 'absolute', left: 14, top: 28, fontSize: 14, fontWeight: 600 }}>{SCRIPT.title}</div>
      <div style={{ position: 'absolute', left: 12, top: 52, display: 'flex', gap: 3 }}>
        {SCRIPT.tags.map((t) => (
          <span key={t} style={{ height: 18, padding: '0 5px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', fontSize: 9, whiteSpace: 'nowrap', background: C.raised, color: C.text2 }}>
            {t}
          </span>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 12, top: 80, width: 172, height: 84, borderRadius: 14, background: C.surface }}>
        <div style={{ position: 'absolute', left: 10, top: 9, fontSize: 10, fontWeight: 600, color: C.lime }}>Hook</div>
        <div style={{ position: 'absolute', right: 10, top: 9, fontSize: 9.5, color: C.text2 }}>0:00–0:03</div>
        <div style={{ position: 'absolute', left: 10, right: 10, top: 26, fontSize: 11, lineHeight: '14px', fontWeight: 500 }}>{SCRIPT.hook}</div>
        <BorderBeam />
      </div>
      {SCRIPT.body.map((b, i) => (
        <div key={b.time} style={{ position: 'absolute', left: 12, top: 172 + i * 70, width: 172, height: 62, borderRadius: 14, background: C.surface }}>
          <div style={{ position: 'absolute', left: 10, top: 8, display: 'flex', alignItems: 'center', gap: 5, fontSize: 9.5, color: C.text2 }}>
            {b.time}
            <Icon name="camera" size={11} color={C.text2} />
          </div>
          <div style={{ position: 'absolute', left: 10, right: 10, top: 24, fontSize: 10.5, lineHeight: '13px', color: C.text, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{b.line}</div>
        </div>
      ))}
      <div style={{ position: 'absolute', left: 12, top: 318, width: 172, height: 28, borderRadius: 999, background: C.raised, display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 600 }}>{SCRIPT.regenerate}</div>
      <div style={{ position: 'absolute', left: 12, top: 352, width: 172, height: 28, borderRadius: 999, background: C.lime, color: C.onLime, display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 600 }}>{SCRIPT.continue}</div>
    </>
  )
}

function MiniPhone({ state, api }: { state: State; api: DemoApi }) {
  const screen = useLater(state.phone, state.phoneAt, state.id)
  return (
    <div style={{ position: 'absolute', left: MINI.x - PHONE.x, top: MINI.y - PHONE.y, width: MINI.w, height: MINI.h, borderRadius: 26, overflow: 'hidden', background: C.bg, color: C.text, fontFamily: sans, boxShadow: '0 0 0 1px #2B2B2B, 0 20px 40px -24px rgba(0,0,0,.6)' }}>
      <div style={{ position: 'absolute', left: 16, top: 9, fontSize: 10, fontWeight: 600 }}>9:41</div>
      <div style={{ position: 'absolute', left: 70, top: 8, width: 56, height: 14, borderRadius: 99, background: '#000' }} />
      <AnimatePresence initial={false}>
        <motion.div
          key={screen}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'absolute', inset: 0 }}
        >
          {screen === 'setup' ? <SetupScreen api={api} /> : screen === 'writing' ? <WritingScreen ticks={state.ticks} /> : <ScriptScreen />}
        </motion.div>
      </AnimatePresence>
      <div style={{ position: 'absolute', left: 68, top: 382, width: 60, height: 3, borderRadius: 99, background: 'rgba(255,255,255,.55)' }} />
    </div>
  )
}

const ON_PHONE: { icon: IconName; name: string; sub: string }[] = [
  { icon: 'split', name: 'Editor engine', sub: 'Swift on AVFoundation, Kotlin on Media3' },
  { icon: 'captions', name: 'Captions', sub: 'Whisper, offline on the phone' },
  { icon: 'mic', name: 'Follow my voice', sub: 'The phone’s own speech recognition' },
  { icon: 'camera', name: 'Takes and drafts', sub: 'Files and SQLite on the phone' },
]

function OnPhone({ device }: { device: boolean }) {
  return (
    <div style={{ position: 'absolute', left: LIST.x - PHONE.x, top: LIST.y - PHONE.y, width: LIST.w, height: LIST.h }}>
      <div style={{ position: 'absolute', left: 0, top: 0, height: 18, display: 'flex', alignItems: 'center' }}>
        <AnimatePresence mode="popLayout" initial={false}>
          {device ? (
            <motion.span key="never" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
              <Chip on style={{ height: 18, fontSize: 10.5 }}>
                Never sent to the server
              </Chip>
            </motion.span>
          ) : (
            <motion.span key="label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ fontSize: 11, color: muted }}>
              Runs on the phone
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {ON_PHONE.map((r, i) => (
        <motion.div
          key={r.name}
          initial={false}
          animate={{ scale: device ? [1, 1.03, 1] : 1 }}
          transition={{ duration: 0.5, delay: device ? 0.2 + i * 0.15 : 0 }}
          style={{
            position: 'absolute',
            left: 0,
            top: 26 + i * 92,
            width: LIST.w,
            height: 84,
            borderRadius: 12,
            background: device ? 'var(--lime-wash)' : 'var(--color-surface)',
            boxShadow: device ? 'inset 0 0 0 1px var(--lime-ink)' : `inset 0 0 0 1px ${line}`,
            transition: `background .4s ease ${device ? 0.2 + i * 0.15 : 0}s, box-shadow .4s ease ${device ? 0.2 + i * 0.15 : 0}s`,
          }}
        >
          <span style={{ position: 'absolute', left: 10, top: 10, width: 24, height: 24, borderRadius: 7, display: 'grid', placeItems: 'center', background: device ? LIME : 'var(--color-surface-hover)', transition: `background .4s ease ${device ? 0.2 + i * 0.15 : 0}s` }}>
            <Icon name={r.icon} size={14} color={device ? ON_LIME : ink} />
          </span>
          <span style={{ position: 'absolute', left: 42, top: 14, right: 8, fontSize: 12, fontWeight: 600, color: ink, whiteSpace: 'nowrap' }}>{r.name}</span>
          <span style={{ position: 'absolute', left: 10, right: 10, top: 42, fontSize: 10.5, lineHeight: '14px', color: muted }}>{r.sub}</span>
        </motion.div>
      ))}
    </div>
  )
}

function PhoneCard({ state, api }: { state: State; api: DemoApi }) {
  return (
    <>
      <Card r={PHONE} lit={has(state, 'phone')} label="Phone app: what runs on the phone" onClick={() => api.go(step('device'))}>
        <Head title="Phone app">
          <Chip>Expo · React Native</Chip>
        </Head>
        <OnPhone device={state.device} />
        <MiniPhone state={state} api={api} />
      </Card>
      {/* the line round everything that never leaves the phone */}
      <svg width={PHONE.w + 16} height={PHONE.h + 16} style={{ position: 'absolute', left: PHONE.x - 8, top: PHONE.y - 8, pointerEvents: 'none', overflow: 'visible' }} aria-hidden="true">
        <motion.rect
          x={1}
          y={1}
          width={PHONE.w + 14}
          height={PHONE.h + 14}
          rx={24}
          fill="none"
          stroke="var(--lime-ink)"
          strokeWidth={1.5}
          strokeDasharray="6 6"
          className={state.device ? 'rarch-flow' : undefined}
          initial={false}
          animate={{ opacity: state.device ? 1 : 0 }}
          transition={{ duration: 0.4 }}
        />
      </svg>
    </>
  )
}

/* ---------------- Supabase ---------------- */

const STAGES: { name: string; code?: boolean; detail: string }[] = [
  { name: 'Token and input', detail: 'Zod ✓' },
  { name: 'Balance', detail: '62 ≥ 2 ✓' },
  { name: 'Spoken words, research', detail: 'if needed ✓' },
  { name: 'Model call', detail: 'Gemma 4 31B ✓' },
  { name: 'Length and language', detail: '148/150 · English ✓' },
  { name: 'save_generated_script', code: true, detail: '−2 · saved ✓' },
]
const ROW_GO = ['checks', 'checks', 'research', 'model', 'length', 'save']

function StageRow({ i, row, state, api }: { i: number; row: Row; state: State; api: DemoApi }) {
  const n = useMarks(state.id, row ? (row.done !== undefined ? [row.on, row.done] : [row.on]) : [])
  const phase = !row ? 0 : n
  const working = phase === 1
  const done = phase === 2
  const s = STAGES[i]
  return (
    <button
      type="button"
      aria-label={`generate-script: ${s.name}`}
      onClick={() => api.go(step(ROW_GO[i]))}
      style={{ position: 'absolute', left: 8, right: 8, top: ROW_TOP + i * ROW_STEP, height: 26, borderRadius: 8, border: 0, padding: '0 8px', margin: 0, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', pointerEvents: 'auto', fontFamily: sans, textAlign: 'left', background: working ? 'var(--lime-wash)' : 'transparent', opacity: row && !has(state, 'gs') ? 0.45 : 1, transition: 'background .3s, opacity .4s' }}
    >
      {done ? (
        <Check size={14} />
      ) : (
        <span className={working ? 'rarch-pulse' : undefined} style={{ width: 14, height: 14, borderRadius: 99, flex: 'none', boxSizing: 'border-box', background: working ? LIME : 'transparent', border: working ? 0 : `1.5px solid ${faint}` }} />
      )}
      <span style={{ fontFamily: s.code ? mono : sans, fontSize: s.code ? 11 : 11.5, fontWeight: working || done ? 600 : 500, color: phase ? ink : muted, whiteSpace: 'nowrap' }}>{s.name}</span>
      <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
        {i === 4 ? <LengthMeter on={done} /> : null}
        <motion.span initial={false} animate={{ opacity: done ? 1 : 0, x: done ? 0 : 6 }} transition={{ duration: 0.3 }} style={{ fontFamily: mono, fontSize: 10, color: ink, whiteSpace: 'nowrap' }}>
          {s.detail}
        </motion.span>
      </span>
    </button>
  )
}

/** 80–125% of the target is kept as written; 148 of 150 is 98.7%. */
function LengthMeter({ on }: { on: boolean }) {
  const w = 58
  const at = (share: number) => (share / 1.5) * w
  return (
    <span style={{ position: 'relative', width: w, height: 8, flex: 'none' }} aria-hidden="true">
      <span style={{ position: 'absolute', left: 0, right: 0, top: 3, height: 2, borderRadius: 2, background: faint }} />
      <span style={{ position: 'absolute', left: at(0.8), width: at(1.25) - at(0.8), top: 1, height: 6, borderRadius: 3, background: 'var(--lime-soft)', boxShadow: 'inset 0 0 0 1px var(--lime-ink)' }} />
      <motion.span initial={false} animate={{ left: on ? at(148 / 150) - 1 : 0, opacity: on ? 1 : 0.4 }} transition={{ type: 'spring', stiffness: 90, damping: 16 }} style={{ position: 'absolute', top: -1, width: 2, height: 10, borderRadius: 2, background: ink }} />
    </span>
  )
}

function Ledger({ state }: { state: State }) {
  const reduce = useReducedMotion()
  return (
    <div style={{ position: 'absolute', left: 12, top: 30, width: 200 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'baseline', fontSize: 10.5 }}>
        <span style={{ fontFamily: mono, color: ink }}>credit_ledger</span>
        <span style={{ color: muted }}>append-only</span>
      </div>
      <div style={{ position: 'absolute', top: 22, left: 0, right: 0, height: 20, display: 'flex', alignItems: 'center', fontFamily: mono, fontSize: 10, color: faint }}>… earlier rows</div>
      <AnimatePresence initial={false}>
        {state.ledger.map((r, i) => {
          const last = i === state.ledger.length - 1
          const delay = reduce ? 0 : last ? state.ledgerAt : 0
          const spend = r === 'spend'
          return (
            <motion.div
              key={r}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, delay }}
              style={{ position: 'absolute', top: 44 + i * 22, left: -4, right: 0, height: 20, padding: '0 4px', borderRadius: 5, display: 'flex', alignItems: 'center', gap: 10, fontFamily: mono, fontSize: 10.5, color: ink }}
            >
              <Fresh delay={delay} />
              <span style={{ width: 28, fontWeight: 600, textAlign: 'right' }}>{spend ? '−2' : '+40'}</span>
              <span style={{ color: muted }}>monthly</span>
              <span>{spend ? 'script' : 'monthly_reset'}</span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

function Balance({ state }: { state: State }) {
  const shown = useLater(state.balance, state.balanceAt, state.id)
  const { value, progress } = useCountUp(shown, 700)
  const pop = progress < 1 ? 1 + 0.06 * Math.sin(Math.PI * progress) : 1
  return (
    <div style={{ position: 'absolute', left: 226, top: 30, width: 118 }}>
      <div style={{ fontFamily: mono, fontSize: 10.5, color: ink }}>credit_balances</div>
      <div style={{ marginTop: 4, fontSize: 28, lineHeight: '32px', fontWeight: 600, color: ink, fontVariantNumeric: 'tabular-nums', transform: `scale(${pop})`, transformOrigin: '0 50%' }}>{value}</div>
      <div style={{ marginTop: 2, fontSize: 10.5, lineHeight: '13px', color: muted }}>a view over the ledger</div>
    </div>
  )
}

function TableChip({ name, state }: { name: 'scripts' | 'trend_sets'; state: State }) {
  const flash = state.flash?.table === name ? state.flash.at : null
  const n = useMarks(state.id, flash === null ? [] : [flash])
  const on = flash !== null && n > 0
  return (
    <Chip code on={on}>
      {name}
      <AnimatePresence>
        {on ? (
          <motion.span key="plus" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} style={{ overflow: 'hidden' }}>
            +1
          </motion.span>
        ) : null}
      </AnimatePresence>
    </Chip>
  )
}

function SupabaseCard({ state, api }: { state: State; api: DemoApi }) {
  const panel = (lit: boolean): CSSProperties => ({ position: 'absolute', borderRadius: 12, background: 'var(--color-surface)', boxShadow: lit ? 'inset 0 0 0 1.5px var(--lime-ink)' : `inset 0 0 0 1px ${line}`, transition: 'box-shadow .4s ease' })
  return (
    <Card r={SUPA} lit={has(state, 'supa')} dim={state.device} label="Supabase: generate-script" onClick={() => api.go(step('checks'))}>
      <Head title="Supabase">
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <Chip>Auth</Chip>
          <Chip>Storage</Chip>
          <Chip on={has(state, 'pg_cron')}>pg_cron</Chip>
        </span>
      </Head>

      <div style={{ ...panel(has(state, 'edge')), left: EDGE.x - SUPA.x, top: EDGE.y - SUPA.y, width: EDGE.w, height: EDGE.h }}>
        <div style={{ position: 'absolute', left: 14, top: 9, height: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: ink }}>Edge Functions</span>
          <span style={{ fontSize: 11, color: muted }}>10, on Deno</span>
        </div>
        <button type="button" aria-label="daily-trends, run by pg_cron" onClick={() => api.go(step('cron'))} style={{ position: 'absolute', right: 10, top: 9, padding: 0, border: 0, background: 'transparent', cursor: 'pointer', pointerEvents: 'auto' }}>
          <Chip code on={has(state, 'daily')}>
            daily-trends
          </Chip>
        </button>
        <div style={{ position: 'absolute', left: 16, top: 36, height: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 7, height: 7, borderRadius: 9, background: has(state, 'gs') ? 'var(--lime-ink)' : faint, transition: 'background .3s' }} />
          <span style={{ fontFamily: mono, fontSize: 12, fontWeight: 600, color: ink }}>generate-script</span>
          <span style={{ fontSize: 10.5, color: muted }}>called by the app</span>
        </div>
        {STAGES.map((_, i) => (
          <StageRow key={i} i={i} row={state.rows[i]} state={state} api={api} />
        ))}
        <div style={{ position: 'absolute', left: 16, top: 226, height: 22, display: 'flex', alignItems: 'center', fontSize: 10.5, color: muted }}>+ 7 more functions</div>
        <button type="button" aria-label="revenuecat-webhook" onClick={() => api.go(step('billing'))} style={{ position: 'absolute', right: 10, top: 226, padding: 0, border: 0, background: 'transparent', cursor: 'pointer', pointerEvents: 'auto' }}>
          <Chip code on={has(state, 'webhook')}>
            revenuecat-webhook
          </Chip>
        </button>
      </div>

      <div style={{ ...panel(has(state, 'pg')), left: PG.x - SUPA.x, top: PG.y - SUPA.y, width: PG.w, height: PG.h }}>
        <div style={{ position: 'absolute', left: 12, right: 10, top: 6, height: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: ink }}>Postgres</span>
          <span style={{ fontSize: 11, color: muted }}>RLS on every table</span>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 5 }}>
            <TableChip name="scripts" state={state} />
            <TableChip name="trend_sets" state={state} />
          </span>
        </div>
        <Ledger state={state} />
        <Balance key={state.id === 'overview' ? 'start' : 'run'} state={state} />
      </div>
    </Card>
  )
}

/* ---------------- the services ---------------- */

function useAt(state: State, at: number | null) {
  const n = useMarks(state.id, at === null ? [] : [at])
  return at !== null && n > 0
}

function SocialCard({ state, api }: { state: State; api: DemoApi }) {
  const on = useAt(state, state.suppliers)
  const box = (x: number, name: string) => (
    <div style={{ position: 'absolute', left: x, top: 42, width: 120, height: 38, borderRadius: 10, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', boxSizing: 'border-box', background: on ? 'var(--lime-wash)' : 'var(--color-surface)', boxShadow: on ? 'inset 0 0 0 1.5px var(--lime-ink)' : `inset 0 0 0 1px ${line}`, transition: 'background .35s, box-shadow .35s' }}>
      <span style={{ width: 7, height: 7, borderRadius: 9, background: on ? 'var(--lime-ink)' : faint }} />
      <span style={{ fontSize: 12, fontWeight: 600, color: ink }}>{name}</span>
    </div>
  )
  return (
    <Card r={SOCIAL} lit={has(state, 'social')} dim={state.device} label="Social data APIs" onClick={() => api.go(step('research'))}>
      <Head title="Social data APIs">
        <Chip style={{ marginLeft: 'auto' }}>2 suppliers</Chip>
      </Head>
      {box(16, 'Supplier A')}
      <span style={{ position: 'absolute', left: 139, top: 52, fontSize: 13, color: muted }}>⇄</span>
      {box(156, 'Supplier B')}
      <div style={{ position: 'absolute', left: 16, top: 92, display: 'flex', gap: 12, fontSize: 11, color: ink }}>
        {(['tiktok', 'instagram', 'youtube'] as const).map((p) => (
          <span key={p} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Icon name={p} size={14} />
            {p === 'tiktok' ? 'TikTok' : p === 'instagram' ? 'Instagram' : 'YouTube'}
          </span>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 122, fontSize: 11, color: ink }}>Trend searches, spoken words, web search</div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 146, fontSize: 11, lineHeight: '15px', color: muted }}>If one fails or finds nothing, the other is tried.</div>
    </Card>
  )
}

function ModelRow({ top, name, job, state, main }: { top: number; name: string; job: string; state: State; main?: boolean }) {
  const g = main ? state.gemma : null
  const n = useMarks(state.id, g ? [g.on, g.done] : [])
  const working = !!g && n === 1
  const done = !!g && n === 2
  const lit = working || done
  return (
    <div style={{ position: 'absolute', left: 16, right: 16, top, height: 44, borderRadius: 10, background: lit ? 'var(--lime-wash)' : 'var(--color-surface)', boxShadow: lit ? 'inset 0 0 0 1.5px var(--lime-ink)' : `inset 0 0 0 1px ${line}`, transition: 'background .35s, box-shadow .35s' }}>
      <div style={{ position: 'absolute', left: 12, top: 7, fontSize: 12.5, fontWeight: 600, color: ink }}>{name}</div>
      <div style={{ position: 'absolute', left: 12, top: 24, fontSize: 10.5, color: muted }}>{job}</div>
      <div style={{ position: 'absolute', right: 10, top: 13, display: 'flex', alignItems: 'center', gap: 6, fontFamily: mono, fontSize: 10, color: ink }}>
        {working ? (
          <>
            <span className="rarch-spin" style={{ width: 12, height: 12, borderRadius: 99, boxSizing: 'border-box', border: `2px solid ${faint}`, borderTopColor: 'var(--lime-ink)' }} />
            writing
          </>
        ) : done ? (
          <>
            <Check size={14} />
            valid JSON
          </>
        ) : g ? (
          <span style={{ color: muted }}>waiting</span>
        ) : main === false && state.gemma ? (
          <span style={{ color: muted }}>not needed</span>
        ) : null}
      </div>
    </div>
  )
}

function OpenRouterCard({ state, api }: { state: State; api: DemoApi }) {
  return (
    <Card r={OR} lit={has(state, 'or')} dim={state.device} label="OpenRouter models" onClick={() => api.go(step('model'))}>
      <Head title="OpenRouter">
        <Chip style={{ marginLeft: 'auto' }}>no data retention</Chip>
      </Head>
      <ModelRow top={44} name="Gemma 4 31B" job="scripts" state={state} main />
      <ModelRow top={96} name="DeepSeek V4.1 Flash" job="chat, and backup for scripts" state={state} main={false} />
      <div style={{ position: 'absolute', left: 16, right: 16, top: 152, fontSize: 11, lineHeight: '15px', color: muted }}>Each is the other’s fallback. Open-weight models only.</div>
      <div style={{ position: 'absolute', left: 16, top: 192, fontFamily: mono, fontSize: 10.5, color: ink }}>data_collection: &quot;deny&quot;</div>
    </Card>
  )
}

// Event names and properties as the app and the website send them.
const EVENT_ROWS: Record<EventId, { props: string; from: 'app' | 'web'; fresh?: string }> = {
  app_opened: { props: '', from: 'app' },
  idea_opened: { props: 'from: home · rank: 2', from: 'app' },
  script_generated: { props: 'source: idea · length_seconds: 60', from: 'app', fresh: 'analytics' },
  get_app_clicked: { props: 'placement: nav', from: 'web', fresh: 'web' },
}

function PostHogCard({ state, api }: { state: State; api: DemoApi }) {
  const events = useLater(state.events, state.eventsAt, state.id)
  return (
    <Card r={PH} lit={has(state, 'ph')} dim={state.device} label="PostHog analytics" onClick={() => api.go(step('analytics'))}>
      <Head title="PostHog">
        <Chip>labels and counts only</Chip>
      </Head>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 40, height: 80, overflow: 'hidden' }}>
        <AnimatePresence initial={false} mode="popLayout">
          {events.map((id, i) => (
            <motion.div
              key={id}
              layout
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              style={{ position: 'absolute', left: 0, right: 0, top: i * 26, height: 24, borderRadius: 6, padding: '0 8px', display: 'flex', alignItems: 'center', gap: 10, fontFamily: mono, fontSize: 11, color: ink, background: 'var(--color-surface)' }}
            >
              {EVENT_ROWS[id].fresh === state.id ? <Fresh delay={0} /> : null}
              <span style={{ fontWeight: 600 }}>{id}</span>
              <span style={{ fontSize: 10, color: muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{EVENT_ROWS[id].props}</span>
              <span style={{ marginLeft: 'auto', fontFamily: sans, fontSize: 9.5, fontWeight: 600, padding: '1px 5px', borderRadius: 4, background: 'var(--color-surface-hover)', color: muted }}>{EVENT_ROWS[id].from}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 130, fontSize: 11, lineHeight: '15px', color: muted }}>Replay masks all text and images, and skips the recorder.</div>
    </Card>
  )
}

function WebsiteCard({ state, api }: { state: State; api: DemoApi }) {
  const row = (top: number, text: ReactNode) => <div style={{ position: 'absolute', left: 16, right: 16, top, fontSize: 12, color: ink }}>{text}</div>
  return (
    <Card r={WEB} lit={has(state, 'web')} dim={state.device} label="Website: rostro.app" onClick={() => api.go(step('web'))}>
      <Head title="Website">
        <Chip code>rostro.app</Chip>
      </Head>
      {row(44, 'Next.js 16.5, a static export in 37 languages')}
      {row(66, 'DigitalOcean App Platform, deploys on its own')}
      <div style={{ position: 'absolute', left: 16, top: 92, display: 'flex', gap: 6 }}>
        <Chip code>main → rostro.app</Chip>
        <Chip code>staging → staging.rostro.app</Chip>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 130, fontSize: 11, lineHeight: '15px', color: muted }}>No link to the app’s database. Clicks go to PostHog.</div>
    </Card>
  )
}

function RevenueCatCard({ state, api }: { state: State; api: DemoApi }) {
  const shown = useAt(state, state.renewal)
  return (
    <Card r={RC} lit={has(state, 'rc')} dim={state.device} label="RevenueCat renewals" onClick={() => api.go(step('billing'))}>
      <Head title="RevenueCat" />
      <div style={{ position: 'absolute', left: 16, top: 38, display: 'flex', gap: 6 }}>
        <Chip>App Store</Chip>
        <Chip>Google Play</Chip>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 70, height: 24, borderRadius: 6, display: 'flex', alignItems: 'center', padding: '0 8px', background: 'var(--color-surface)', boxShadow: shown && has(state, 'rc') ? 'inset 0 0 0 1.5px var(--lime-ink)' : `inset 0 0 0 1px ${line}`, transition: 'box-shadow .35s' }}>
        <AnimatePresence mode="wait" initial={false}>
          {shown ? (
            <motion.span key="renewal" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ fontFamily: mono, fontSize: 10.5, color: ink, whiteSpace: 'nowrap' }}>
              <b>RENEWAL</b> · rostro_pro_quarterly
            </motion.span>
          ) : (
            <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ fontSize: 10.5, color: muted }}>
              The app buys; the stores report renewals
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 108, fontSize: 11, lineHeight: '15px', color: muted }}>Webhook: shared secret checked, then the event (Zod), applied once.</div>
    </Card>
  )
}

/* ---------------- wires and packets ---------------- */

const WIRES: Record<Wire, string> = {
  A: `M 412 ${BUTTON[1]} H 436 Q 444 ${BUTTON[1]} 444 ${BUTTON[1] - 8} V ${rowY(0) + 8} Q 444 ${rowY(0)} 452 ${rowY(0)} H 476`,
  B: `M 832 ${rowY(2)} C 862 ${rowY(2)} 856 180 884 180`,
  C: `M 832 ${rowY(3)} C 868 ${rowY(3)} 852 344 884 344`,
  D: 'M 832 120 C 852 120 860 117 884 117',
  E: 'M 884 610 H 864 Q 856 610 856 602 V 344 Q 856 336 848 336 H 832',
  F: 'M 310 492 V 528',
  G: 'M 464 606 H 424',
}

function Wires({ state }: { state: State }) {
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }} aria-hidden="true">
      {(Object.keys(WIRES) as Wire[]).map((k) => {
        const on = has(state, k)
        return (
          <path
            key={k}
            d={WIRES[k]}
            className={on ? 'rarch-flow' : undefined}
            style={{ fill: 'none', stroke: on ? 'var(--lime-ink)' : faint, strokeWidth: on ? 1.75 : 1, strokeDasharray: on ? '5 3' : '3 5', strokeLinecap: 'round', opacity: state.device ? 0.25 : 1, transition: 'stroke .4s, stroke-width .4s, opacity .5s' }}
          />
        )
      })}
    </svg>
  )
}

function keyframes(pts: readonly XY[]) {
  const d = [0]
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = d[d.length - 1] || 1
  return { xs: pts.map((p) => p[0]), ys: pts.map((p) => p[1]), times: d.map((v) => v / total) }
}

function Packets({ state }: { state: State }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <>
      {state.packets.map((p) => {
        const { xs, ys, times } = keyframes(p.pts)
        const delay = p.delay ?? 0
        const move = { duration: p.dur, delay, times, ease: 'easeInOut' as const }
        const fade = { duration: p.dur, delay, times: [0, 0.08, 0.9, 1] }
        return (
          <motion.div
            key={`${state.id}-${p.key}`}
            initial={{ x: xs[0], y: ys[0], opacity: 0, scale: 0.6 }}
            animate={{ x: xs, y: ys, opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.85] }}
            transition={{ x: move, y: move, opacity: fade, scale: fade }}
            style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: 20, pointerEvents: 'none' }}
          >
            <span
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transform: 'translate(-50%, -50%)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                whiteSpace: 'nowrap',
                padding: '4px 10px 4px 7px',
                borderRadius: 999,
                background: 'var(--color-solid)',
                color: 'var(--color-on-solid)',
                fontFamily: mono,
                fontSize: 11,
                fontWeight: 600,
                boxShadow: '0 0 0 3px var(--lime-soft), 0 8px 22px -8px rgba(0,0,0,.5)',
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 9, background: LIME, boxShadow: `0 0 0 1.5px ${ON_LIME}` }} />
              {p.label}
            </span>
          </motion.div>
        )
      })}
    </>
  )
}

/* ---------------- the scene ---------------- */

function TopBar({ state }: { state: State }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 26, top: 16, height: 26, display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: ink }}>How a script gets made</span>
        <span style={{ fontSize: 12.5, color: muted }}>Rostro, from the tap to the database</span>
      </div>
      <div style={{ position: 'absolute', right: 24, top: 16, height: 26, display: 'flex', alignItems: 'center', gap: 8 }}>
        <AnimatePresence initial={false}>
          {state.clock ? (
            <motion.span key="clock" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 999, background: LIME, color: ON_LIME, fontFamily: mono, fontSize: 11.5, fontWeight: 600 }}>
              {state.clock}
            </motion.span>
          ) : null}
        </AnimatePresence>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 26, padding: '0 12px', borderRadius: 999, background: 'var(--color-card)', boxShadow: `inset 0 0 0 1px ${line}`, fontSize: 12, color: ink, overflow: 'hidden' }}>
          <span style={{ width: 7, height: 7, borderRadius: 9, background: state.flow === 'Overview' ? faint : 'var(--lime-ink)' }} />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={state.flow} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.3 }} style={{ fontFamily: state.flow.includes('-') ? mono : sans, whiteSpace: 'nowrap' }}>
              {state.flow}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </>
  )
}

function Scene({ state, api }: { state: State; api: DemoApi }) {
  return (
    <div className="rarch" style={{ position: 'absolute', inset: 0, width: W, height: H, fontFamily: sans, color: ink }}>
      <style href="rostro-architecture" precedence="medium">
        {STYLES}
      </style>
      <TopBar state={state} />
      <Wires state={state} />
      <PhoneCard state={state} api={api} />
      <SupabaseCard state={state} api={api} />
      <SocialCard state={state} api={api} />
      <OpenRouterCard state={state} api={api} />
      <PostHogCard state={state} api={api} />
      <WebsiteCard state={state} api={api} />
      <RevenueCatCard state={state} api={api} />
      <Packets state={state} />
    </div>
  )
}

export default function RostroArchitectureDemo({ caption }: { caption?: string | null }) {
  return <DemoStage<State> title="Rostro: how a script gets made" frame="none" canvas={{ w: W, h: H }} steps={STEPS} render={(state, api) => <Scene state={state} api={api} />} caption={caption} />
}
