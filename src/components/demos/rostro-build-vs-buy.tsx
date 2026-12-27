'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { CSSProperties, ReactNode } from 'react'

import { geist, geistMono, hostGrotesk } from './fonts'
import { useCountUp } from './rostro-ui'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'

/*
 * 22 December 2026: the day Rostro's video editor went from "buy a kit" to
 * "our own engine". One clock axis for the day, the events as cards, a cost
 * meter on the left and the engine test's checklist on the right. Times are
 * Lagos time (WAT). Copy follows Rostro's decision log and commit history for
 * that day; IMG.LY's tier prices are left out on purpose.
 */

/* ---------------- canvas and colours ---------------- */

const W = 1200
const H = 700
const pct = (x: number, y: number): Point => ({ x: Math.round((x / W) * 1000) / 10, y: Math.round((y / H) * 1000) / 10 })
const WIDE = { scale: 1, at: { x: 50, y: 50 } }

const LIME = '#DCFB6E'
const ON_LIME = '#0B0B0B'
/** Lime for lines and rings: lighter on dark, a deep olive on light so it still shows on white (see CSS). */
const LIME_LINE = 'var(--bvb-line)'
const LIME_SOFT = 'var(--bvb-soft)'
const INK = 'var(--color-ink)'
const PROSE = 'var(--color-prose)'
const MUTED = 'var(--color-muted)'
const FAINT = 'var(--color-faint)'
const LINE = 'var(--color-line)'
const CARD = 'var(--color-card)'
const SURFACE = 'var(--color-surface)'
const MONO = geistMono.style.fontFamily
const DISPLAY = hostGrotesk.style.fontFamily
const EASE = [0.22, 1, 0.36, 1] as const
const limeFill: CSSProperties = { background: LIME, color: ON_LIME, boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.07)' }

/* ---------------- the day ---------------- */

// clock axis, 09:00 → 20:00
const AX0 = 64
const AX1 = 1136
const AXY = 150
const DAY0 = 9 * 60
const DAY1 = 20 * 60
const ax = (minutes: number) => AX0 + ((minutes - DAY0) / (DAY1 - DAY0)) * (AX1 - AX0)
const dotY = (level: number) => AXY - 16 - level * 18

type Id = 'plan' | 'shortlist' | 'request' | 'reply' | 'writing' | 'offer' | 'question' | 'test' | 'results' | 'decision' | 'evening'
type Ev = { id: Id; at?: number; stamp: string; title: string; tag: string; h: number; level?: number }

const hm = (h: number, m: number) => h * 60 + m

/** Every event of the day, in order. `h` is the card's open height. */
const EVENTS: Ev[] = [
  { id: 'plan', stamp: '23 Nov', title: 'The plan: buy an editing kit', tag: 'Plan', h: 170 },
  { id: 'shortlist', at: hm(11, 1), stamp: '11:01', title: 'Five ways to get an editor', tag: 'Shortlist', h: 262 },
  { id: 'request', at: hm(11, 15), stamp: '11:15', title: 'A quote request goes to IMG.LY', tag: 'Form', h: 256 },
  { id: 'reply', at: hm(11, 35), stamp: '11:35', title: 'IMG.LY replies and asks for a call', tag: 'Email', h: 146 },
  { id: 'writing', at: hm(13, 38), stamp: '13:38', title: 'Everything stays in writing', tag: 'Email', h: 238 },
  { id: 'offer', at: hm(15, 24), stamp: '15:24', title: 'IMG.LY’s offer arrives', tag: 'Offer', h: 214 },
  { id: 'question', at: hm(15, 27), stamp: '15:27', title: 'Daniel asks a question', tag: 'Question', h: 252, level: 1 },
  { id: 'test', at: hm(15, 32), stamp: '15:32', title: '“Build the test.”', tag: 'Daniel', h: 156, level: 2 },
  { id: 'results', at: hm(16, 9), stamp: '16:09', title: 'Our own engine passes in the iPhone simulator', tag: 'Test', h: 160 },
  { id: 'decision', at: hm(16, 32), stamp: '16:32', title: 'Decision: our own engine', tag: 'Decision', h: 204 },
  { id: 'evening', at: hm(19, 17), stamp: '19:17', title: 'Both apps run on our own engine', tag: 'Commit', h: 176 },
]
const CALL = hm(13, 30)
const TEST_FROM = hm(15, 32)
const TEST_TO = hm(16, 9)

/* ---------------- state ---------------- */

type Meter = 'none' | 'quote' | 'offer' | 'compare' | 'own'
type Check = 'idle' | 'testing' | 'results' | 'all'
type State = { at: number; minutes: number; meter: Meter; check: Check; end: boolean }

const S = (at: number, meter: Meter, check: Check, end = false): State => ({ at, minutes: EVENTS[at].at ?? DAY0, meter, check, end })

/* ---------------- layout ---------------- */

const PANEL_Y = 196
const PANEL_H = 488
const METER_X = 24
const SIDE_W = 292
const FEED = { x: 336, y: PANEL_Y, w: 528, h: PANEL_H }
const CHECK_X = 884
const ROW = 40
const GAP = 8

const dot = (i: number) => pct(ax(EVENTS[i].at ?? DAY0), dotY(EVENTS[i].level ?? 0))

/* ---------------- the script ---------------- */

const STEPS: DemoStep<State>[] = [
  {
    label: '22 Dec. The editor screens are designed, and the plan from 23 Nov says buy an editing kit to run them.',
    state: S(0, 'none', 'idle'),
    cursor: pct(AX0, AXY),
    zoom: WIDE, phone: { x: 25.5, y: 50 },
    hold: 2400,
  },
  {
    label: '11:01 Five options, judged by how much of our own design survives. Every kit is priced by quote.',
    state: S(1, 'quote', 'idle'),
    cursor: dot(1),
    click: true,
    zoom: { scale: 1.35, at: { x: 46, y: 44 } }, phone: { x: 50, y: 40 },
    hold: 3300,
  },
  {
    label: '11:15 A quote request goes to IMG.LY, the first choice, and work starts on a bridge to their engine.',
    state: S(2, 'quote', 'idle'),
    cursor: dot(2),
    click: true,
    zoom: WIDE,
    hold: 3000,
  },
  {
    label: '11:35 IMG.LY replies fast, asking for user numbers, launch dates, the editor design and a call.',
    state: S(3, 'quote', 'idle'),
    cursor: dot(3),
    click: true,
    zoom: WIDE,
    hold: 2400,
  },
  {
    label: '13:38 No call: everything stays in writing, and the reply carries three editor screens from Figma.',
    state: S(4, 'quote', 'idle'),
    cursor: dot(4),
    click: true,
    zoom: WIDE,
    hold: 2800,
  },
  {
    label: '15:24 IMG.LY’s offer: per-user pricing, thousands of euros a year before launch, more per user after.',
    state: S(5, 'offer', 'idle'),
    cursor: pct(METER_X + 200, PANEL_Y + 204),
    zoom: { scale: 1.36, at: { x: 37, y: 58 } }, phone: { x: 50, y: 62 },
    hold: 3300,
  },
  {
    label: '15:27 Daniel asks why we can’t build it ourselves. Both phones already ship free video tools.',
    state: S(6, 'compare', 'idle'),
    cursor: dot(6),
    click: true,
    zoom: { scale: 1.4, at: { x: 50, y: 46 } }, phone: { x: 50, y: 38 },
    hold: 3300,
  },
  {
    label: '15:32 “Build the test.” A test engine goes up on Apple’s AVFoundation, under the same screens.',
    state: S(7, 'compare', 'testing'),
    cursor: dot(7),
    click: true,
    zoom: WIDE,
    hold: 2400,
  },
  {
    label: '16:09 It passes in the simulator: preview, split, 2× and 20× speed, export with sound, no watermark.',
    state: S(8, 'compare', 'results'),
    cursor: pct(CHECK_X + 140, PANEL_Y + 98),
    zoom: { scale: 1.55, at: { x: 86, y: 63 } },
    hold: 3400,
  },
  {
    label: '16:32 Decision: our own engine, AVFoundation on iPhone and Media3 on Android. IMG.LY comes out.',
    state: S(9, 'own', 'all'),
    cursor: dot(9),
    click: true,
    zoom: WIDE,
    hold: 3000,
  },
  {
    label: '19:17 Both apps run the editor on the in-house engine. Android’s on-device tests come next.',
    state: S(10, 'own', 'all'),
    cursor: dot(10),
    click: true,
    zoom: WIDE,
    hold: 2800,
  },
  {
    label: 'No licence fee, no per-user price, no watermark, and nothing leaves the phone.',
    state: S(10, 'own', 'all', true),
    cursor: null,
    zoom: WIDE,
    hold: 4200,
  },
]

/* ---------------- small pieces ---------------- */

const CSS = `
.bvb { --bvb-line: color-mix(in srgb, #DCFB6E 74%, var(--color-ink)); --bvb-soft: color-mix(in srgb, #DCFB6E 30%, transparent); }
:root[data-theme="light"] .bvb { --bvb-line: #5F7C00; --bvb-soft: color-mix(in srgb, #8DB000 26%, transparent); }
@keyframes bvb-halo { from { transform: scale(1); opacity: .55 } to { transform: scale(2.7); opacity: 0 } }
@keyframes bvb-spin { to { transform: rotate(360deg) } }
@keyframes bvb-stripes { to { background-position: 16px 0 } }
@keyframes bvb-sweep { from { transform: translateX(-110%) } to { transform: translateX(330%) } }
.bvb-halo { animation: bvb-halo 1.6s ease-out infinite }
.bvb-spin { animation: bvb-spin .9s linear infinite; transform-origin: 50% 50% }
.bvb-stripes { background-image: linear-gradient(-45deg, var(--color-faint) 25%, transparent 25%, transparent 50%, var(--color-faint) 50%, var(--color-faint) 75%, transparent 75%); background-size: 16px 16px; animation: bvb-stripes .8s linear infinite }
.bvb-sweep { animation: bvb-sweep 1.4s cubic-bezier(.45,0,.55,1) infinite }
@media (prefers-reduced-motion: reduce) { .bvb-halo, .bvb-spin, .bvb-stripes, .bvb-sweep { animation: none } }
`

function Styles() {
  return (
    <style href="rostro-build-vs-buy" precedence="medium">
      {CSS}
    </style>
  )
}

/** Children that rise in one after another when a card opens. Off with Reduce Motion. */
function useRise() {
  const reduce = useReducedMotion()
  return (k: number, base = 0.2) =>
    reduce ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { delay: base + k * 0.08, duration: 0.4, ease: EASE } }
}

function CheckGlyph({ size = 12, color = ON_LIME }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.4 6.3l2.3 2.3 4.9-5.1" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PhoneGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="4.5" y="1.5" width="9" height="15" rx="2.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="7.5" y="13.2" width="3" height="1.3" rx=".65" fill="currentColor" />
    </svg>
  )
}

function CalendarGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1.5" y="2.5" width="11" height="10" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.8 5.6h10.4M4.6 1.2v2.4M9.4 1.2v2.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function Pill({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 9px', borderRadius: 999, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', background: SURFACE, color: MUTED, ...style }}>
      {children}
    </span>
  )
}

const panel = (x: number): CSSProperties => ({ position: 'absolute', left: x, top: PANEL_Y, width: SIDE_W, height: PANEL_H, borderRadius: 20, background: CARD, boxShadow: `inset 0 0 0 1px ${LINE}` })
const prose: CSSProperties = { fontSize: 14.5, lineHeight: '21px', color: PROSE }

/* ---------------- header and clock ---------------- */

function Header({ minutes }: { minutes: number }) {
  const { value } = useCountUp(minutes, 900)
  const clock = `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
  return (
    <>
      <div style={{ position: 'absolute', left: 32, top: 22 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: MUTED }}>Rostro · the video editor · 22 December 2026</div>
        <div style={{ marginTop: 4, fontFamily: DISPLAY, fontWeight: 800, fontSize: 28, lineHeight: '34px', letterSpacing: '-0.01em' }}>Buy an editing kit, or build our own?</div>
      </div>
      <div style={{ position: 'absolute', right: 32, top: 20, textAlign: 'right' }}>
        <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 34, lineHeight: '40px', fontVariantNumeric: 'tabular-nums' }} aria-label={`Time ${clock}`}>
          {clock}
        </div>
        <div style={{ fontSize: 12, color: MUTED }}>Lagos time</div>
      </div>
    </>
  )
}

/* ---------------- the clock axis ---------------- */

function Axis({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const move = reduce ? { duration: 0 } : { duration: 0.9, ease: EASE }
  const nowX = ax(state.minutes)
  const testing = state.at >= 7
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: AX0, top: AXY - 1, width: AX1 - AX0, height: 2, borderRadius: 2, background: FAINT }} />
      {Array.from({ length: 12 }, (_, k) => {
        const x = ax((9 + k) * 60)
        return (
          <div key={k}>
            <div style={{ position: 'absolute', left: x - 0.5, top: AXY + 3, width: 1, height: 5, background: FAINT }} />
            <div style={{ position: 'absolute', left: x - 24, top: AXY + 11, width: 48, textAlign: 'center', fontFamily: MONO, fontSize: 12, color: MUTED }}>{`${String(9 + k).padStart(2, '0')}:00`}</div>
          </div>
        )
      })}
      {/* the test's window, 15:32 → 16:09 */}
      <motion.div
        initial={false}
        animate={{ width: testing ? Math.max(0, ax(Math.min(state.minutes, TEST_TO)) - ax(TEST_FROM)) : 0, opacity: testing ? 1 : 0 }}
        transition={move}
        style={{ position: 'absolute', left: ax(TEST_FROM), top: AXY - 5, height: 10, borderRadius: 999, background: LIME_SOFT }}
      />
      {/* the day so far */}
      <motion.div initial={false} animate={{ width: nowX - AX0 }} transition={move} style={{ position: 'absolute', left: AX0, top: AXY - 1.5, height: 3, borderRadius: 3, background: LIME_LINE }} />
      <motion.div
        initial={false}
        animate={{ x: nowX }}
        transition={move}
        style={{ position: 'absolute', left: -6, top: AXY - 6, width: 12, height: 12, borderRadius: 999, ...limeFill }}
      />
      {/* the call they were invited to, at 13:30 CET (the same clock as Lagos) */}
      <AnimatePresence>
        {state.at >= 3 ? (
          <motion.div
            key="call"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: state.at >= 4 ? 0.6 : 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            style={{ position: 'absolute', left: ax(CALL) - 25, top: dotY(1) - 11 }}
          >
            <div style={{ width: 50, height: 22, borderRadius: 999, border: `1px dashed ${MUTED}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11.5, color: MUTED, background: SURFACE }}>
              <span style={{ textDecoration: state.at >= 4 ? 'line-through' : 'none' }}>Call</span>
            </div>
            <div style={{ position: 'absolute', left: 24.5, top: 22, width: 1, height: AXY - dotY(1) - 11, borderLeft: `1px dashed ${FAINT}` }} />
          </motion.div>
        ) : null}
      </AnimatePresence>
      {EVENTS.map((e, i) =>
        e.at === undefined ? null : (
          <Dot key={e.id} e={e} reached={i <= state.at} active={i === state.at && !state.end} onClick={() => api.go(i)} />
        ),
      )}
    </div>
  )
}

function Dot({ e, reached, active, onClick }: { e: Ev; reached: boolean; active: boolean; onClick: () => void }) {
  const reduce = useReducedMotion()
  const x = ax(e.at ?? DAY0)
  const y = dotY(e.level ?? 0)
  return (
    <>
      <div style={{ position: 'absolute', left: x - 0.5, top: y + 5, width: 1, height: AXY - y - 5, background: reached ? LIME_LINE : FAINT, transition: 'background .4s' }} />
      <button
        type="button"
        onClick={onClick}
        aria-label={`${e.stamp}: ${e.title}`}
        style={{ position: 'absolute', left: x - 10, top: y - 10, width: 20, height: 20, padding: 0, border: 0, background: 'none', cursor: 'pointer', pointerEvents: 'auto' }}
      >
        {active && !reduce ? <span className="bvb-halo" style={{ position: 'absolute', inset: 4, borderRadius: 999, background: LIME }} /> : null}
        <motion.span
          initial={false}
          animate={{ scale: active ? 1.25 : 1 }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 16 }}
          style={{
            position: 'absolute',
            inset: 4,
            borderRadius: 999,
            transition: 'background .35s, box-shadow .35s',
            ...(reached ? limeFill : { background: CARD, boxShadow: `inset 0 0 0 1.5px ${FAINT}` }),
          }}
        />
      </button>
    </>
  )
}

/* ---------------- cost meter ---------------- */

const METER_COPY: Record<Meter, { big: string; sub: string; kit: string; foot: string }> = {
  none: { big: 'Not priced', sub: 'The plan is to buy a kit and pay for its licence.', kit: '—', foot: 'The editor screens are designed in Figma.' },
  quote: { big: 'By quote', sub: 'Every kit on the list is priced by quote.', kit: 'By quote', foot: 'The price isn’t public: it takes a quote.' },
  offer: { big: 'Thousands of €', sub: 'a year before launch, more per user after.', kit: 'Thousands a year', foot: 'Priced per monthly user, in tiers.' },
  compare: { big: 'Thousands of €', sub: 'a year before launch, more per user after.', kit: 'Thousands a year', foot: 'First estimate to build our own: 3 to 5 extra weeks.' },
  own: { big: '€0', sub: 'No licence fee and no per-user price.', kit: 'Not needed', foot: 'Both phones ship the video tools for free.' },
}

function MeterPanel({ meter }: { meter: Meter }) {
  const reduce = useReducedMotion()
  const copy = METER_COPY[meter]
  const priced = meter === 'offer' || meter === 'compare' || meter === 'own'
  const both = meter === 'compare' || meter === 'own'
  const own = meter === 'own'
  const t = reduce ? { duration: 0 } : { duration: 0.9, ease: EASE }
  const swap = reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -14 }, transition: { duration: 0.35, ease: EASE } }
  return (
    <div style={panel(METER_X)}>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>Cost per year</span>
        <Pill style={own ? limeFill : undefined}>{own ? 'Plan: own engine' : 'Plan: editing kit'}</Pill>
      </div>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 52, height: 118 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={copy.big + copy.sub} {...swap}>
            <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 32, lineHeight: '36px', letterSpacing: '-0.01em' }}>{copy.big}</div>
            <div style={{ marginTop: 8, fontSize: 14, lineHeight: '20px', color: MUTED }}>{copy.sub}</div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* bars */}
      <div style={{ position: 'absolute', left: 20, right: 20, top: 178 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 500 }}>
          <span style={{ color: own ? MUTED : INK }}>Editing kit</span>
          <span style={{ fontFamily: MONO, fontSize: 12.5, color: MUTED }}>{copy.kit}</span>
        </div>
        <div style={{ position: 'relative', marginTop: 8, height: 10, borderRadius: 999, background: SURFACE, overflow: 'hidden' }}>
          {meter === 'quote' ? <div className="bvb-stripes" style={{ position: 'absolute', inset: 0 }} /> : null}
          <motion.div
            initial={false}
            animate={{ width: priced ? '74%' : '0%', backgroundColor: own ? 'color-mix(in srgb, var(--color-ink) 18%, transparent)' : LIME }}
            transition={{ ...t, delay: reduce ? 0 : meter === 'offer' ? 0.45 : 0 }}
            style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 999 }}
          />
        </div>
      </div>
      <motion.div initial={false} animate={{ opacity: both ? 1 : 0, y: both ? 0 : 6 }} transition={t} style={{ position: 'absolute', left: 20, right: 20, top: 226 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 500 }}>
          <span>Our own engine</span>
          <span style={{ fontFamily: MONO, fontSize: 12.5, color: own ? INK : MUTED }}>€0 licence</span>
        </div>
        <div style={{ position: 'relative', marginTop: 8, height: 10, borderRadius: 999, background: SURFACE }}>
          <motion.span
            initial={false}
            animate={{ scale: own && !reduce ? [1, 1.6, 1] : 1 }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
            style={{ position: 'absolute', left: 0, top: 0, width: 10, height: 10, borderRadius: 999, ...limeFill }}
          />
        </div>
      </motion.div>

      {/* cost as users grow: no numbers, just the shape of each bill */}
      <motion.div initial={false} animate={{ opacity: priced ? 1 : 0.35 }} transition={t} style={{ position: 'absolute', left: 20, right: 20, top: 280 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, fontWeight: 500 }}>
          <span>As users grow</span>
          <span style={{ display: 'flex', gap: 10, fontSize: 11.5, color: MUTED }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <i style={{ width: 12, height: 2, borderRadius: 2, background: MUTED }} />
              Kit
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, opacity: both ? 1 : 0, transition: 'opacity .5s' }}>
              <i style={{ width: 12, height: 3, borderRadius: 2, background: LIME_LINE }} />
              Own
            </span>
          </span>
        </div>
        <svg width={252} height={104} viewBox="0 0 252 104" style={{ display: 'block', marginTop: 8, overflow: 'visible' }} aria-hidden="true">
          <text x="2" y="10" style={{ fontSize: 11, fill: MUTED, fontFamily: geist.style.fontFamily }}>€ a year</text>
          <line x1="100" y1="16" x2="100" y2="80" style={{ stroke: FAINT }} strokeDasharray="3 4" />
          <line x1="2" y1="80" x2="250" y2="80" style={{ stroke: FAINT }} />
          <motion.path
            d="M2 48 L100 48 C150 48 198 32 250 8"
            fill="none"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray={own ? '4 5' : undefined}
            initial={false}
            animate={{ pathLength: priced ? 1 : 0, opacity: priced ? (own ? 0.55 : 1) : 0 }}
            transition={{ ...t, duration: reduce ? 0 : 1.1, delay: reduce ? 0 : meter === 'offer' ? 0.6 : 0 }}
            style={{ stroke: own ? MUTED : INK }}
          />
          <motion.path
            d="M2 78 L250 78"
            fill="none"
            strokeWidth={own ? 3.5 : 3}
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: both ? 1 : 0, opacity: both ? 1 : 0 }}
            transition={{ ...t, duration: reduce ? 0 : 1 }}
            style={{ stroke: LIME_LINE }}
          />
          <text x="2" y="98" style={{ fontSize: 11, fill: MUTED, fontFamily: geist.style.fontFamily }}>Now</text>
          <text x="100" y="98" textAnchor="middle" style={{ fontSize: 11, fill: MUTED, fontFamily: geist.style.fontFamily }}>Launch</text>
          <text x="250" y="98" textAnchor="end" style={{ fontSize: 11, fill: MUTED, fontFamily: geist.style.fontFamily }}>More users</text>
        </svg>
      </motion.div>

      <div style={{ position: 'absolute', left: 20, right: 20, top: 420, fontSize: 13.5, lineHeight: '19px', color: MUTED }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={copy.foot} {...swap}>
            {copy.foot}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

/* ---------------- checklist ---------------- */

type ItemState = 'idle' | 'testing' | 'pass' | 'slow'
type Item = { title: string; pass: string; first?: 'later' | 'slow'; early?: string }

/** What the editor uses, and what the test showed for each (16:09, then 16:32). */
const ITEMS: Item[] = [
  { title: 'Preview and play', pass: 'the real video, playhead in time' },
  { title: 'Split', pass: 'at 0:08' },
  { title: 'Speed 2×', pass: 'an 8.5 s piece plays in about 4.3 s' },
  { title: 'Speed 20×', pass: 'silent, held to the 0.5 s minimum' },
  { title: 'Export with sound', pass: 'exactly 4.77 s, picture and sound' },
  { title: 'No watermark', pass: 'there’s no vendor watermark' },
  { title: 'Trim and delete', pass: 'both trim ends, and delete a clip', first: 'later', early: 'not tried yet' },
  { title: 'Timeline pictures', pass: '13 pictures in under a second', first: 'slow', early: 'they appear, but take about 20 s' },
]

function itemState(check: Check, item: Item): ItemState {
  if (check === 'all') return 'pass'
  if (check === 'results') return item.first === 'slow' ? 'slow' : item.first === 'later' ? 'idle' : 'pass'
  if (check === 'testing') return item.first ? 'idle' : 'testing'
  return 'idle'
}

const STATUS: Record<Check, string> = {
  idle: 'Not tested yet',
  testing: 'Testing in the iPhone simulator',
  results: 'Tested in the iPhone simulator',
  all: 'Everything the editor uses',
}

function ChecklistPanel({ check }: { check: Check }) {
  const states = ITEMS.map((item) => itemState(check, item))
  const passed = states.filter((s) => s === 'pass').length
  const { value } = useCountUp(passed, check === 'results' ? 1500 : 700)
  return (
    <div style={panel(CHECK_X)}>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>Capabilities passed</span>
        <Pill style={passed === ITEMS.length ? limeFill : { color: INK }}>
          <span style={{ fontFamily: MONO, fontVariantNumeric: 'tabular-nums' }}>
            {value} of {ITEMS.length}
          </span>
        </Pill>
      </div>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 50, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: MUTED }}>
        <StatusIcon state={check === 'testing' ? 'testing' : check === 'idle' ? 'idle' : 'pass'} size={16} />
        {STATUS[check]}
      </div>
      <div style={{ position: 'absolute', left: 20, right: 16, top: 84 }}>
        {ITEMS.map((item, i) => (
          <CheckRow key={item.title} item={item} state={states[i]} order={i} check={check} />
        ))}
      </div>
    </div>
  )
}

function CheckRow({ item, state, order, check }: { item: Item; state: ItemState; order: number; check: Check }) {
  const reduce = useReducedMotion()
  // during the 16:09 step the six tested items tick one after another, once the camera has settled
  const delay = reduce ? 0 : check === 'results' ? 0.5 + order * 0.24 : check === 'all' ? 0.35 + Math.max(0, order - 6) * 0.3 : 0.06 * order
  const detail = state === 'pass' ? item.pass : state === 'slow' || (state === 'idle' && check === 'results') ? item.early ?? '' : ''
  return (
    <div style={{ height: 46, display: 'flex', alignItems: 'center', gap: 12 }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          initial={reduce ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 20, delay }}
          style={{ display: 'flex', flexShrink: 0 }}
        >
          <StatusIcon state={state} size={22} />
        </motion.span>
      </AnimatePresence>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 500, lineHeight: '19px', color: state === 'pass' ? INK : MUTED, transition: `color .3s ${delay}s` }}>{item.title}</div>
        <div style={{ height: 17 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {detail ? (
              <motion.div
                key={detail}
                initial={reduce ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, delay: reduce ? 0 : delay + 0.08 }}
                style={{ fontSize: 12.5, lineHeight: '17px', color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {detail}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function StatusIcon({ state, size }: { state: ItemState; size: number }) {
  if (state === 'pass') {
    return (
      <span style={{ width: size, height: size, borderRadius: 999, display: 'grid', placeItems: 'center', ...limeFill }}>
        <CheckGlyph size={Math.round(size * 0.58)} />
      </span>
    )
  }
  const r = size / 2 - 1.5
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ display: 'block' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="1.5" style={{ stroke: FAINT }} />
      {state === 'testing' ? (
        <g className="bvb-spin">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${r * 1.6} ${r * 10}`} style={{ stroke: LIME_LINE }} />
        </g>
      ) : null}
      {state === 'slow' ? <path d={`M${size / 2} ${size * 0.28} V${size / 2} L${size * 0.66} ${size * 0.6}`} fill="none" strokeWidth="1.5" strokeLinecap="round" style={{ stroke: MUTED }} /> : null}
    </svg>
  )
}

/* ---------------- event feed ---------------- */

function Feed({ state, api }: { state: State; api: DemoApi }) {
  const items: { i: number; y: number; h: number }[] = []
  let y = 0
  for (let i = state.at; i >= 0; i--) {
    const h = i === state.at ? EVENTS[i].h : ROW
    items.push({ i, y, h })
    y += h + GAP
  }
  const mask = 'linear-gradient(to bottom, #000 calc(100% - 70px), transparent)'
  return (
    <div style={{ position: 'absolute', left: FEED.x, top: FEED.y, width: FEED.w, height: FEED.h, maskImage: mask, WebkitMaskImage: mask }}>
      <AnimatePresence initial={false}>
        {items.map(({ i, y: top, h }) => (
          <FeedCard key={EVENTS[i].id} e={EVENTS[i]} y={top} h={h} active={i === state.at} onOpen={() => api.go(i)} />
        ))}
      </AnimatePresence>
    </div>
  )
}

function FeedCard({ e, y, h, active, onOpen }: { e: Ev; y: number; h: number; active: boolean; onOpen: () => void }) {
  const reduce = useReducedMotion()
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 210, damping: 28 }
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: -26, height: h, scale: 0.97 }}
      animate={{ opacity: y + ROW > FEED.h ? 0 : 1, y, height: h, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={spring}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: FEED.w,
        overflow: 'hidden',
        borderRadius: 18,
        background: CARD,
        boxShadow: active ? `inset 0 0 0 1.5px ${LIME_LINE}, 0 18px 40px -26px rgb(0 0 0 / 0.5)` : `inset 0 0 0 1px ${LINE}`,
        transition: 'box-shadow .4s',
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${e.stamp}: ${e.title}`}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: ROW, padding: '0 14px 0 10px', border: 0, background: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            height: 22,
            padding: '0 8px',
            borderRadius: 999,
            fontFamily: MONO,
            fontSize: 12.5,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            transition: 'background .3s, color .3s',
            ...(active ? limeFill : { background: SURFACE, color: MUTED }),
          }}
        >
          {e.stamp}
        </span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: active ? 600 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: active ? INK : PROSE }}>{e.title}</span>
        <span style={{ fontSize: 12, color: MUTED }}>{e.tag}</span>
      </button>
      <AnimatePresence initial={false}>
        {active ? (
          <motion.div
            key="body"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3, delay: reduce ? 0 : 0.12 } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            style={{ padding: '6px 18px 0' }}
          >
            <Body id={e.id} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  )
}

/* ---------------- card bodies ---------------- */

const KITS = [
  { name: 'IMG.LY CE.SDK', fit: 'Our screens on their engine', cost: 'Quote, yearly', pick: true },
  { name: 'BytePlus', fit: 'From CapCut’s owner, our UI', cost: 'Quote', pick: true },
  { name: 'Meishe', fit: 'Full short-video engine', cost: 'Quote' },
  { name: 'Banuba', fit: 'Its own screens, restyled', cost: 'Quote, monthly' },
  { name: 'Build our own', fit: 'Full control', cost: 'Months of building' },
]

const ASKS = [
  'Price at 5k, 50k and 250k monthly users',
  'Their engine under our own screens, not their editor UI',
  'Free: 720p with our watermark. Pro: 1080p without',
  'Music included, or our own source',
  'A 30-day trial key',
]

function Body({ id }: { id: Id }) {
  const rise = useRise()
  switch (id) {
    case 'plan':
      return (
        <>
          <motion.div {...rise(0)} style={{ ...prose, paddingLeft: 12, borderLeft: `3px solid ${LIME_LINE}` }}>
            An editor SDK saves months but adds licensing cost.
            <div style={{ marginTop: 4, fontWeight: 600, color: INK }}>Decided: buy an SDK.</div>
          </motion.div>
          <motion.div {...rise(1)} style={{ ...prose, marginTop: 12, color: MUTED }}>
            By 22 Dec the CapCut-style editor screens are designed in Figma.
          </motion.div>
        </>
      )
    case 'shortlist':
      return (
        <>
          <motion.div {...rise(0)} style={{ ...prose, color: MUTED, marginBottom: 8 }}>
            Judged by how much of our own design we keep.
          </motion.div>
          {KITS.map((k, i) => (
            <motion.div
              key={k.name}
              {...rise(i + 1, 0.25)}
              style={{ display: 'grid', gridTemplateColumns: '156px 1fr 136px', alignItems: 'center', height: 34, borderTop: i ? `1px solid ${LINE}` : undefined }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600 }}>
                {k.name}
                {k.pick ? <span style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 6px', borderRadius: 999, ...limeFill }}>Pick</span> : null}
              </span>
              <span style={{ fontSize: 13, color: PROSE, whiteSpace: 'nowrap' }}>{k.fit}</span>
              <span style={{ fontFamily: MONO, fontSize: 12, color: MUTED, textAlign: 'right' }}>{k.cost}</span>
            </motion.div>
          ))}
        </>
      )
    case 'request':
      return (
        <>
          <motion.div {...rise(0)} style={{ ...prose, color: MUTED, marginBottom: 6 }}>
            Through their sales form. It asks for:
          </motion.div>
          {ASKS.map((a, i) => (
            <motion.div key={a} {...rise(i + 1, 0.25)} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 27, fontSize: 14, color: INK }}>
              <span style={{ width: 18, height: 18, borderRadius: 999, display: 'grid', placeItems: 'center', flexShrink: 0, fontFamily: MONO, fontSize: 10.5, background: SURFACE, color: MUTED }}>{i + 1}</span>
              {a}
            </motion.div>
          ))}
          <motion.div {...rise(7, 0.25)} style={{ display: 'flex', gap: 10, marginTop: 8, paddingTop: 9, borderTop: `1px solid ${LINE}`, fontSize: 13, color: MUTED }}>
            <span style={{ fontFamily: MONO, fontSize: 12.5, color: INK }}>11:18</span>
            Work starts on their engine: a Swift bridge, every screen in React Native.
          </motion.div>
        </>
      )
    case 'reply':
      return (
        <>
          <motion.div {...rise(0)} style={prose}>
            They ask for user numbers, launch dates and the editor design, and invite us to a call.
          </motion.div>
          <motion.div {...rise(1)} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
            <Pill style={{ color: INK, border: `1px dashed ${MUTED}`, background: 'none', height: 26 }}>
              <CalendarGlyph />
              Call · 13:30 CET
            </Pill>
            <span style={{ fontSize: 13, color: MUTED }}>Invite</span>
          </motion.div>
        </>
      )
    case 'writing':
      return (
        <>
          <motion.div {...rise(0)} style={{ paddingLeft: 12, borderLeft: `3px solid ${LIME_LINE}` }}>
            <div style={{ fontSize: 16, fontWeight: 500, lineHeight: '22px' }}>“Still no meeting, since I can respond via writing.”</div>
            <div style={{ marginTop: 2, fontSize: 12.5, color: MUTED }}>Daniel</div>
          </motion.div>
          <motion.div {...rise(1)} style={{ ...prose, marginTop: 10, color: MUTED }}>
            The reply turns down the call and attaches three editor screens:
          </motion.div>
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            {(['Timeline', 'Captions', 'Export sheet'] as const).map((name, i) => (
              <motion.div
                key={name}
                {...rise(i + 2, 0.25)}
                style={{ flex: 1, height: 66, borderRadius: 12, background: SURFACE, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px' }}
              >
                <MiniFrame kind={i} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{name}</div>
                  <div style={{ fontSize: 11.5, color: MUTED }}>Figma frame</div>
                </div>
              </motion.div>
            ))}
          </div>
          <motion.div {...rise(5, 0.25)} style={{ marginTop: 10, fontSize: 13, color: MUTED }}>
            Their side confirms: our own screens on their engine work on iOS and Android.
          </motion.div>
        </>
      )
    case 'offer':
      return (
        <>
          <motion.div {...rise(0)} style={{ ...prose, color: MUTED }}>
            Per-user monthly pricing, with a 30-day trial switched on.
          </motion.div>
          <motion.div {...rise(1)} style={{ marginTop: 8, fontFamily: DISPLAY, fontWeight: 800, fontSize: 22, lineHeight: '27px', letterSpacing: '-0.01em' }}>
            Thousands of euros a year before launch, more per user after.
          </motion.div>
          {['No price yet at the 5,000 to 50,000 users we planned for', '“Monthly active user” isn’t defined'].map((t, i) => (
            <motion.div key={t} {...rise(i + 2)} style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: i ? 4 : 12, fontSize: 13.5, color: PROSE }}>
              <span style={{ width: 6, height: 6, borderRadius: 999, background: MUTED, flexShrink: 0 }} />
              {t}
            </motion.div>
          ))}
        </>
      )
    case 'question':
      return (
        <>
          <motion.div {...rise(0)} style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 25, lineHeight: '30px', letterSpacing: '-0.015em' }}>
            “Why can’t we just build ourselves?”
          </motion.div>
          <motion.div {...rise(0)} style={{ marginTop: 2, fontSize: 12.5, color: MUTED }}>
            Daniel, while the follow-up email is drafted
          </motion.div>
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            {[
              { name: 'Editing kit', text: 'Thousands of € a year, more as we grow. The hard parts are tested on thousands of phones.' },
              { name: 'Our own engine', text: 'Costs nothing and doesn’t grow with users. First estimate: 3 to 5 extra weeks.', lime: true },
            ].map((c, i) => (
              <motion.div key={c.name} {...rise(i + 1, 0.3)} style={{ flex: 1, padding: '10px 12px', borderRadius: 12, background: SURFACE, boxShadow: c.lime ? `inset 0 0 0 1px ${LIME_LINE}` : undefined }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</div>
                <div style={{ marginTop: 3, fontSize: 12.5, lineHeight: '17px', color: PROSE }}>{c.text}</div>
              </motion.div>
            ))}
          </div>
          <motion.div {...rise(3, 0.3)} style={{ marginTop: 10, fontSize: 13, color: MUTED }}>
            Both phones already ship free video tools: AVFoundation on iPhone, Media3 on Android.
          </motion.div>
        </>
      )
    case 'test':
      return (
        <>
          <motion.div {...rise(0)} style={prose}>
            A test engine on Apple’s AVFoundation, behind the same editor adapter, so the screens stay as they are.
          </motion.div>
          <motion.div {...rise(1)} style={{ marginTop: 12 }}>
            <div style={{ fontFamily: MONO, fontSize: 12, color: MUTED }}>Building in the iPhone simulator</div>
            <div style={{ position: 'relative', marginTop: 6, height: 6, borderRadius: 999, background: SURFACE, overflow: 'hidden' }}>
              <span className="bvb-sweep" style={{ position: 'absolute', top: 0, bottom: 0, width: '32%', borderRadius: 999, background: LIME_LINE }} />
            </div>
          </motion.div>
        </>
      )
    case 'results':
      return (
        <>
          <motion.div {...rise(0)} style={prose}>
            Tested in the simulator. Fixed on the way: a black preview, and an export crash from a thread mistake.
          </motion.div>
          <motion.div {...rise(1)} style={{ display: 'flex', gap: 10, marginTop: 10, padding: '8px 10px', borderRadius: 10, background: SURFACE, fontFamily: MONO, fontSize: 12, color: MUTED }}>
            <span style={{ color: INK }}>16:05</span>
            test an editor engine built on Apple’s own video framework
          </motion.div>
        </>
      )
    case 'decision':
      return (
        <>
          {[
            { os: 'iPhone', engine: 'AVFoundation, Apple’s video framework' },
            { os: 'Android', engine: 'Media3, Google’s library (Apache-2.0)' },
          ].map((p, i) => (
            <motion.div key={p.os} {...rise(i)} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 40, marginTop: i ? 6 : 0, padding: '0 12px', borderRadius: 12, background: SURFACE }}>
              <PhoneGlyph />
              <span style={{ width: 64, fontSize: 14, fontWeight: 600 }}>{p.os}</span>
              <span style={{ flex: 1, fontSize: 13.5, color: PROSE }}>{p.engine}</span>
              <span style={{ width: 18, height: 18, borderRadius: 999, display: 'grid', placeItems: 'center', ...limeFill }}>
                <CheckGlyph size={11} />
              </span>
            </motion.div>
          ))}
          <motion.div {...rise(2)} style={{ ...prose, marginTop: 10, color: MUTED }}>
            By 17:02 IMG.LY’s code and install step are out of the app, and the Android engine is written.
          </motion.div>
        </>
      )
    case 'evening':
      return (
        <>
          <motion.div {...rise(0)} style={{ padding: '9px 12px', borderRadius: 10, background: SURFACE, fontFamily: MONO, fontSize: 12.5, lineHeight: '18px', color: INK }}>
            <span style={{ color: MUTED }}>feat(editor): </span>run the editor on our own engine on iPhone and Android, without IMG.LY
          </motion.div>
          <motion.div {...rise(1)} style={{ ...prose, marginTop: 10, color: MUTED }}>
            The Android app builds with the new engine and opens on the emulator. Its editor tests come next.
          </motion.div>
        </>
      )
  }
}

/** A tiny drawing of each Figma frame sent with the reply: timeline, captions, export sheet. */
function MiniFrame({ kind }: { kind: number }) {
  const block = 'color-mix(in srgb, var(--color-ink) 16%, transparent)'
  return (
    <div style={{ position: 'relative', width: 28, height: 50, borderRadius: 6, background: CARD, boxShadow: `inset 0 0 0 1px ${LINE}`, overflow: 'hidden', flexShrink: 0 }}>
      <div style={{ position: 'absolute', left: 4, right: 4, top: 4, height: kind === 2 ? 18 : 24, borderRadius: 3, background: block }} />
      {kind === 0 ? (
        <>
          {[31, 36, 41].map((t) => (
            <div key={t} style={{ position: 'absolute', left: 3, right: 3, top: t, height: 3, borderRadius: 2, background: block }} />
          ))}
          <div style={{ position: 'absolute', left: 13, top: 29, width: 1.5, height: 17, background: LIME_LINE }} />
        </>
      ) : kind === 1 ? (
        <>
          <div style={{ position: 'absolute', left: 7, right: 7, top: 21, height: 3, borderRadius: 2, background: INK }} />
          <div style={{ position: 'absolute', left: 3, right: 3, top: 34, height: 4, borderRadius: 2, background: LIME_LINE }} />
          <div style={{ position: 'absolute', left: 3, right: 3, top: 41, height: 3, borderRadius: 2, background: block }} />
        </>
      ) : (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 26, borderRadius: '6px 6px 0 0', background: SURFACE, boxShadow: `inset 0 1px 0 ${LINE}` }}>
          <div style={{ position: 'absolute', left: 4, right: 4, top: 5, height: 4, borderRadius: 2, background: block }} />
          <div style={{ position: 'absolute', left: 4, right: 4, top: 11, height: 4, borderRadius: 2, background: block }} />
          <div style={{ position: 'absolute', left: 4, right: 4, top: 18, height: 5, borderRadius: 3, background: INK }} />
        </div>
      )}
    </div>
  )
}

/* ---------------- end card ---------------- */

function EndCard() {
  const reduce = useReducedMotion()
  const lines = ['No licence fee.', 'No per-user price.', 'No watermark.', 'Nothing leaves the phone.']
  const stats = [
    { big: '€0', small: 'licence a year' },
    { big: '8 of 8', small: 'capabilities passed' },
    { big: '1 hour', small: 'from “Build the test” to the decision' },
  ]
  const item = (k: number) => (reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.2 + k * 0.14, duration: 0.5, ease: EASE } })
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      transition={{ duration: 0.45, ease: EASE }}
      style={{
        position: 'absolute',
        left: FEED.x,
        top: FEED.y,
        width: FEED.w,
        height: FEED.h,
        borderRadius: 20,
        background: CARD,
        boxShadow: `inset 0 0 0 1.5px ${LIME_LINE}, 0 30px 60px -30px rgb(0 0 0 / 0.55)`,
        padding: '34px 36px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <motion.div {...item(0)} style={{ fontSize: 13, fontWeight: 500, color: MUTED }}>
        22 December: quote in the morning, our own engine by the evening
      </motion.div>
      <div style={{ marginTop: 16 }}>
        {lines.map((l, i) => (
          <motion.div key={l} {...item(i + 1)} style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: DISPLAY, fontWeight: 800, fontSize: 32, lineHeight: '44px', letterSpacing: '-0.015em' }}>
            <span style={{ width: 12, height: 12, borderRadius: 999, flexShrink: 0, ...limeFill }} />
            {l}
          </motion.div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 26 }}>
        {stats.map((s, i) => (
          <motion.div key={s.small} {...item(i + 5)} style={{ flex: 1, padding: '12px 14px', borderRadius: 14, background: SURFACE }}>
            <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 20, lineHeight: '26px' }}>{s.big}</div>
            <div style={{ marginTop: 2, fontSize: 12.5, lineHeight: '17px', color: MUTED }}>{s.small}</div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}

/* ---------------- the screen ---------------- */

function Screen({ state, api }: { state: State; api: DemoApi }) {
  return (
    <div className={`${geist.className} bvb`} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: INK }}>
      <Styles />
      <Header minutes={state.minutes} />
      <Axis state={state} api={api} />
      <MeterPanel meter={state.meter} />
      <Feed state={state} api={api} />
      <ChecklistPanel check={state.check} />
      <AnimatePresence>{state.end ? <EndCard key="end" /> : null}</AnimatePresence>
    </div>
  )
}

export default function RostroBuildVsBuyDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="22 December: quote in the morning, our own engine by the evening"
      frame="none"
      canvas={{ w: W, h: H }}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
