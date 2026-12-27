'use client'

/* eslint-disable @next/next/no-img-element -- small local SVGs inside a scaled demo canvas */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { DemoStage, type DemoApi, type DemoStep } from './stage'
import {
  AppShell,
  Button,
  Calendar,
  Caret,
  Choice,
  ClientDashboard,
  DayDivider,
  FileCard,
  GRADIENT,
  HOSTS,
  Icon,
  Modal,
  Num,
  Panel,
  REQUESTS,
  SlotMeter,
  StatusTag,
  Tabs,
  Toast,
  WORKER,
  WORKSPACE,
  stripes,
  surfaceUrl,
  useTyped,
  type ActivityEntry,
  type ShellPage,
  type StatusKey,
  type Surface,
  type TeloaRequest,
} from './teloa-ui'

/*
 * One plan request through Teloa's three apps: the client sends it, the admin
 * confirms the date and assigns a worker, the worker uploads a delivery, the admin
 * clears it for the client, the client approves it, and the oldest queued request
 * takes the free slot.
 */

const W = 1280
const H = 800
/** The browser's tab strip, drawn in the canvas: the stage's address can't change per step. */
const TAB_H = 36
const APP_H = H - TAB_H
const EASE = [0.22, 1, 0.36, 1] as const

type Scene =
  | 'dash'
  | 'create'
  | 'sent'
  | 'slot'
  | 'timeline'
  | 'started'
  | 'assign'
  | 'worker'
  | 'task'
  | 'upload'
  | 'review'
  | 'delivered'
  | 'approved'
  | 'promoted'
type State = { scene: Scene }

const SURFACE: Record<Scene, Surface> = {
  dash: 'client', create: 'client', sent: 'client', slot: 'client', delivered: 'client', approved: 'client', promoted: 'client',
  timeline: 'admin', started: 'admin', assign: 'admin', review: 'admin',
  worker: 'worker', task: 'worker', upload: 'worker',
}
const PATH: Record<Scene, string> = {
  dash: 'dashboard', create: 'dashboard', sent: 'dashboard', slot: 'dashboard', promoted: 'dashboard',
  delivered: 'plan-requests?request=24', approved: 'plan-requests?request=24',
  timeline: 'plan-requests?request=24', started: 'plan-requests?request=24', assign: 'plan-requests?request=24', review: 'plan-requests?request=24',
  worker: 'dashboard', task: 'tasks/24', upload: 'tasks/24',
}
/** Where each app's part of the story starts, for the tab strip. */
const FIRST: Record<Surface, number> = { client: 0, admin: 4, worker: 7 }

/** Moments inside a step (ms after it starts): fields filling, a file landing, a list refreshing. */
const PHASES: Partial<Record<Scene, readonly number[]>> = {
  create: [1150, 1550, 1950, 2300, 2750, 3100, 3300],
  sent: [700],
  slot: [350],
  started: [500],
  assign: [350],
  upload: [450, 950, 2500],
  promoted: [750],
}
const NONE: readonly number[] = []

// ---------- the request (sample data in the app's own wording) ----------

const TITLE = 'Spring launch page'
const ACTIVITY = 'Landing Page Design'
const BRIEF = 'A landing page for our spring launch: a hero with the new product shot, three feature blocks, a pricing strip and a sign-up form.'
const NOTE = 'Hero first, then the pricing strip.'
const UPLOAD_NOTE = 'Hero, features and pricing strip are in. Mobile layout included.'
const FILE = { name: 'spring-launch-v1.png', size: '1.8 MB' }
const CLIENT = WORKSPACE.brand
const CLIENT_FULL = WORKSPACE.user.name
const WORKER_SHORT = 'Tunde A.'
const WORKER_FIRST = WORKER.first

/** Seeded Product activity types (ActivityTypeSeeder), as the select lists them. */
const PRODUCT_TYPES = ['Product Design', 'SaaS Design', 'Web App Designs', 'Mobile App Designs', 'Dashboard Design', 'Website Designs', 'Landing Page Design']

const SPRING: TeloaRequest = { title: TITLE, kind: 'plan', type: 'Product', activityType: ACTIVITY, submitted: 'Dec 5, 2026', date: 'Dec 5', brief: 'A landing page for our spring launch', status: 'timeline_pending' }
/** Sent later the same day while both plan slots were in use, so it waits as Queued. */
const HOLIDAY: TeloaRequest = { title: 'Holiday ad set', kind: 'plan', type: 'Marketing', activityType: 'Digital Ads & Social Media', submitted: 'Dec 5, 2026', date: 'Dec 5', brief: 'Six ads for the winter sale', status: 'queued' }
/** The replica's rows, a week on: one plan slot in use, nothing queued. */
const BASE: TeloaRequest[] = REQUESTS.filter((r) => r.title !== HOLIDAY.title).map((r) => (r.title === 'Mobile onboarding screens' ? { ...r, status: 'completed' as StatusKey } : r))
const withStatus = (r: TeloaRequest, status: StatusKey): TeloaRequest => ({ ...r, status })

const SLOT_STATUSES: StatusKey[] = ['timeline_pending', 'assigned', 'in_progress', 'in_review', 'quote_sent', 'change_requested', 'awaiting_payment']
/** The dashboard counts as DashboardController works them out. */
function countStats(rows: TeloaRequest[]) {
  return {
    active: rows.filter((r) => r.kind === 'plan' && SLOT_STATUSES.includes(r.status)).length,
    custom: rows.filter((r) => r.kind === 'custom').length,
    inProgress: rows.filter((r) => r.status === 'in_progress' || r.status === 'assigned').length,
    timelinePending: rows.filter((r) => r.status === 'timeline_pending').length,
    inReview: rows.filter((r) => r.status === 'in_review').length,
  }
}

const LANDED = 'has just landed. Approve the work or request a revision.'
const EARLIER: { day: string; items: ActivityEntry[] }[] = [
  {
    day: 'NOV 25',
    items: [
      { before: 'You got a new message from Teloa Admin regarding', request: 'AI audio visualizer app', time: '1:00 PM', unread: true },
      { before: 'A deliverable for your project', request: 'Mobile onboarding screens', after: LANDED, time: '11:20 AM' },
    ],
  },
  { day: 'NOV 24', items: [{ request: 'Investor deck refresh', after: 'moved from Timeline pending to In progress. Due Dec 9.', time: '4:50 PM' }] },
]
const UNQUEUED: ActivityEntry = { before: 'A slot opened up, so', request: HOLIDAY.title, after: "is now active. We'll confirm its timeline next.", time: '5:05 PM', unread: true }
const TODAY: ActivityEntry[] = [
  { before: 'A deliverable for your project', request: TITLE, after: LANDED, time: '4:52 PM', unread: true },
  { request: TITLE, after: 'moved from Timeline pending to In progress. Due Dec 18.', time: '10:14 AM' },
]

// ---------- hooks ----------

/** How many of `times` have passed since `key` last changed; all of them with reduced motion. */
function usePhase(key: string, times: readonly number[]) {
  const reduce = useReducedMotion()
  const [run, setRun] = useState({ key, n: 0 })
  if (run.key !== key) setRun({ key, n: 0 })
  useEffect(() => {
    if (reduce) return
    const ids = times.map((t, i) => setTimeout(() => setRun((r) => (r.key === key ? { key, n: Math.max(r.n, i + 1) } : r)), t))
    return () => ids.forEach(clearTimeout)
  }, [key, times, reduce])
  if (reduce) return times.length
  return run.key === key ? run.n : 0
}

// ---------- small pieces ----------

const grow = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { duration: 0.45, ease: EASE } }

/** The pixel-bar mark from teloa-logo-white.svg, as the tab's icon. */
function Mark() {
  return (
    <svg width="14" height="11" viewBox="0 0 96 72" aria-hidden="true" className="shrink-0">
      <path d="M12 4H78V10H72V16H66V22H0V16H6V10H12Z" fill="currentColor" />
      <path d="M54 28H96V34H90V40H84V46H42V40H48V34H54Z" fill="currentColor" />
      <path d="M12 52H90V58H84V64H78V70H0V64H6V58H12Z" fill="currentColor" />
    </svg>
  )
}

const TAB_W = 300
const ORDER: Surface[] = ['client', 'admin', 'worker']

/** Three browser tabs, one per subdomain, so it's always clear which app is on screen. */
function TabStrip({ surface, path, onPick }: { surface: Surface; path: string; onPick: (s: Surface) => void }) {
  const reduce = useReducedMotion()
  const i = ORDER.indexOf(surface)
  return (
    <div className="absolute inset-x-0 top-0 flex items-end bg-[#232323] px-3 [:root[data-theme=light]_&]:bg-[#f1f1f1]" style={{ height: TAB_H, fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
      <motion.span
        aria-hidden
        className="absolute bottom-0 rounded-t-[7px] bg-[#3A3A3A] [:root[data-theme=light]_&]:bg-white"
        style={{ left: 12, width: TAB_W, height: 29 }}
        initial={false}
        animate={{ x: i * (TAB_W + 4) }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 34 }}
      />
      {ORDER.map((s, k) => {
        const on = s === surface
        return (
          <button
            key={s}
            type="button"
            onClick={() => onPick(s)}
            className={`relative me-1 flex h-[29px] cursor-pointer items-center gap-2 px-3 text-[12px] transition-colors duration-300 ${on ? 'text-[#F5F3F0] [:root[data-theme=light]_&]:text-black/85' : 'text-[#F5F3F0]/40 hover:text-[#F5F3F0]/70 [:root[data-theme=light]_&]:text-black/45'}`}
            style={{ width: TAB_W }}
          >
            <Mark />
            {on ? <Icon name="lock" size={10} className="opacity-60" /> : null}
            <span className="relative min-w-0 flex-1 truncate text-start">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={on ? path : 'host'} className="block truncate" initial={reduce ? false : { opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.18 }}>
                  {on ? surfaceUrl(s, path) : HOSTS[s]}
                </motion.span>
              </AnimatePresence>
            </span>
            {k < ORDER.length - 1 && !on && ORDER[k + 1] !== surface ? <span aria-hidden className="absolute end-[-3px] top-2 h-3.5 w-px bg-white/10 [:root[data-theme=light]_&]:bg-black/10" /> : null}
          </button>
        )
      })}
    </div>
  )
}

/** The delivered file: a landing page drawn small, standing in for spring-launch-v1.png. */
function LandingShot() {
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" className="block size-full" aria-hidden="true">
      <defs>
        <linearGradient id="trf-hero" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#DCEBC4" />
          <stop offset="1" stopColor="#A9C98E" />
        </linearGradient>
      </defs>
      <rect width="160" height="120" fill="#EFECE6" />
      <rect x="10" y="8" width="20" height="4" fill="#1C1C1C" />
      <rect x="92" y="9" width="9" height="2" fill="#1C1C1C" opacity=".35" />
      <rect x="105" y="9" width="9" height="2" fill="#1C1C1C" opacity=".35" />
      <rect x="118" y="9" width="9" height="2" fill="#1C1C1C" opacity=".35" />
      <rect x="132" y="7" width="18" height="6" fill="#1C1C1C" />
      <rect x="10" y="25" width="60" height="7" fill="#1C1C1C" />
      <rect x="10" y="35" width="46" height="7" fill="#1C1C1C" />
      <rect x="10" y="47" width="58" height="2.4" fill="#1C1C1C" opacity=".3" />
      <rect x="10" y="52" width="44" height="2.4" fill="#1C1C1C" opacity=".3" />
      <rect x="10" y="60" width="24" height="7" fill="#1C1C1C" />
      <rect x="37" y="60" width="20" height="7" fill="none" stroke="#1C1C1C" strokeWidth=".8" />
      <rect x="80" y="22" width="70" height="47" fill="url(#trf-hero)" />
      <rect x="104" y="32" width="22" height="30" rx="4" fill="#F7F5F0" opacity=".9" />
      <circle cx="115" cy="41" r="5" fill="#A9C98E" />
      {[10, 57, 104].map((x) => (
        <g key={x}>
          <rect x={x} y="78" width="46" height="18" fill="#FFFFFF" />
          <rect x={x + 4} y="82" width="6" height="6" fill="#A9C98E" />
          <rect x={x + 4} y="91" width="30" height="2" fill="#1C1C1C" opacity=".3" />
        </g>
      ))}
      <rect x="0" y="102" width="160" height="18" fill="#1C1C1C" />
      <rect x="10" y="108" width="30" height="3" fill="#EFECE6" opacity=".7" />
      <rect x="124" y="106" width="26" height="7" fill="#DCEBC4" />
    </svg>
  )
}

/** The success window's drawing (kind "done"); its check draws itself. */
function DoneArt() {
  const reduce = useReducedMotion()
  const grid = Array.from({ length: 18 }, (_, i) => `M${10.5 + i * 12} 0V140`).join('') + Array.from({ length: 11 }, (_, i) => `M0 ${10.5 + i * 12}H220`).join('')
  return (
    <svg viewBox="0 0 220 140" className="h-[112px] w-[176px]" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="trf-fade" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(110 70) scale(110 70)">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="trf-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="140">
          <rect width="220" height="140" fill="url(#trf-fade)" />
        </mask>
      </defs>
      <g mask="url(#trf-mask)">
        <path d={grid} stroke="#F5F3F0" strokeOpacity="0.08" />
      </g>
      <rect x="74.5" y="22.5" width="72" height="90" fill="#141414" stroke="#F5F3F0" strokeOpacity="0.35" />
      <path d="M74.5 36.5H146.5" stroke="#F5F3F0" strokeOpacity="0.2" />
      <path d="M84 46.5H136M84 54.5H124" stroke="#F5F3F0" strokeOpacity="0.25" strokeDasharray="3 3" />
      <motion.path d="M93 82.5L104 93.5L129 66.5" stroke="#F5F3F0" strokeOpacity="0.85" strokeWidth="2" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.25, ease: EASE }} />
      <path d="M74.5 122.5H146.5M74.5 119V126M146.5 119V126" stroke="#F5F3F0" strokeOpacity="0.2" />
    </svg>
  )
}

/** A status change in a thread: old tag → new tag, an optional date note, the time last. */
function StatusLine({ from, to, note, time }: { from: StatusKey; to: StatusKey; note?: string; time: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
      <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5 text-[11px] text-[#F5F3F0]/50">
        <StatusTag status={from} size="sm" />
        <span className="text-[#F5F3F0]/35">→</span>
        <StatusTag status={to} size="sm" />
        {note ? <span>{note}</span> : null}
      </span>
      <time className="text-[10px] text-[#F5F3F0]/30">{time}</time>
    </div>
  )
}

/** An activity line in a thread, e.g. "John Okafor created the request". */
function EventLine({ children, time }: { children: ReactNode; time: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
      <span className="text-[11px] text-[#F5F3F0]/50">{children}</span>
      <time className="text-[10px] text-[#F5F3F0]/30">{time}</time>
    </div>
  )
}

/** A message bubble, signed with the sender's label (the admin's is the workspace setting "Teloa Admin"). */
function Msg({ sender, time, wide, children }: { sender: string; time: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <div className={`${wide ? 'w-full max-w-[320px]' : 'max-w-[70%]'} border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-xs/[18px] whitespace-pre-line text-[#F5F3F0]/90`}>{children}</div>
      <span className="text-[10px] text-[#F5F3F0]/35">
        {sender} · {time}
      </span>
    </div>
  )
}

/** The thread's composer, or its locked line. */
function Composer({ placeholder, locked }: { placeholder: string; locked?: string | null }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {locked ? (
        <motion.div key="locked" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex min-h-14 w-full shrink-0 items-center justify-center border-t border-[#262626] bg-[#141414] px-4 text-center text-[11px] text-[#F5F3F0]/45">
          {locked}
        </motion.div>
      ) : (
        <motion.div key="open" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-14 w-full shrink-0 items-center gap-3 border-t border-[#373737] bg-[#141414] py-2 ps-4 pe-2">
          <p className="flex-1 truncate text-xs/5 text-[#F5F3F0]/40">{placeholder}</p>
          <span className="inline-flex size-8 items-center justify-center text-[#F5F3F0]/55"><Icon name="smile" /></span>
          <span className="inline-flex size-8 items-center justify-center text-[#F5F3F0]/55"><Icon name="paperclip" /></span>
          <span className="inline-flex size-10 shrink-0 items-center justify-center bg-[#F5F3F0] text-[#181818]"><Icon name="arrowRight" /></span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** A small square checkbox that ticks itself (the shadcn one the app uses). */
function Box({ checked, size = 14 }: { checked: boolean; size?: number }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center border transition-colors duration-200 ${checked ? 'border-[#F5F3F0] bg-[#F5F3F0]' : 'border-[#555555]'}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size - 4} height={size - 4} fill="none" stroke="#181818" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <motion.path d="M20 6 9 17l-5-5" initial={false} animate={{ pathLength: checked ? 1 : 0 }} transition={{ duration: 0.3 }} />
      </svg>
    </span>
  )
}

/** The status filter strip with its counts rolling. */
function FilterStrip({ items, active = 'All' }: { items: [string, number][]; active?: string }) {
  return (
    <div className="inline-flex w-fit shrink-0 border border-[#373737]">
      {items.map(([label, n], i) => {
        const on = label === active
        return (
          <span key={label} className={`flex h-9 items-center gap-2 px-3.5 text-xs whitespace-nowrap ${i ? 'border-s border-[#373737]' : ''} ${on ? 'bg-[#F5F3F0]/[0.06] font-medium text-[#F5F3F0]' : 'text-[#F5F3F0]/60'}`}>
            {label}
            <Num value={n} className={`text-[11px] font-normal ${on ? 'text-[#F5F3F0]/60' : 'text-[#F5F3F0]/35'}`} />
          </span>
        )
      })}
    </div>
  )
}

/** "Plan requests" with the List / Board switch. */
function PageHeading({ title }: { title: string }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-4">
      <p className="text-[28px]/[32px] font-medium tracking-[-0.07em]">{title}</p>
      <div className="flex border border-[#373737]">
        <span className="inline-flex h-8 items-center bg-[#F5F3F0]/[0.06] px-3.5 text-xs font-medium">List</span>
        <span className="inline-flex h-8 items-center border-s border-[#373737] px-3.5 text-xs text-[#F5F3F0]/50">Board</span>
      </div>
    </div>
  )
}

type ListRow = { title: string; meta: string; status: StatusKey; date: string }

/** The list beside a request (RequestListPanel); `dense` is the staff size. */
function RequestList({ rows, selected, dense }: { rows: ListRow[]; selected: string; dense?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <section className="flex min-h-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#373737] bg-[#141414] px-4">
        <span className="flex items-center gap-2 text-[11px] font-medium">
          <span className="tracking-[0.04em] text-[#F5F3F0]/50 uppercase">Requests</span>
          <Num value={rows.length} className="font-normal text-[#F5F3F0]/35" />
        </span>
        <span className="text-[11px] text-[#F5F3F0]/50">Newest first</span>
      </header>
      <ul className="min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {rows.map((r) => {
            const on = r.title === selected
            return (
              <motion.li key={r.title} initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden">
                <div className={`flex items-start justify-between gap-4 border-b border-[#262626] px-4 py-3.5 ${on ? 'bg-[#F5F3F0]/[0.06]' : ''}`}>
                  <span className="grid min-w-0 gap-1">
                    <span className={`truncate font-medium ${dense ? 'text-xs' : 'text-[13px]'} ${on ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/90'}`}>{r.title}</span>
                    <span className={`truncate ${dense ? 'text-[11px] text-[#F5F3F0]/45' : 'text-xs text-[#F5F3F0]/50'}`}>{r.meta}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-2">
                    <StatusTag status={r.status} />
                    <span className={dense ? 'text-[10px] text-[#F5F3F0]/40' : 'text-[11px] text-[#F5F3F0]/45'}>{r.date}</span>
                  </span>
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </section>
  )
}

/** The block above a request's tabs: eyebrow, title, status, the label/value strip, extras. */
function DetailHead({ eyebrow, status, right, props, children }: { eyebrow: string; status: ReactNode; right?: ReactNode; props: [string, ReactNode][]; children?: ReactNode }) {
  return (
    <div className="shrink-0 bg-[#171717]">
      <header className="flex items-start justify-between gap-4 border-b border-[#262626] px-5 py-[18px]">
        <div className="grid min-w-0 gap-1.5">
          <p className="text-[11px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">{eyebrow}</p>
          <p className="text-xl/6 font-medium">{TITLE}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 self-end">
          {status}
          {right}
        </div>
      </header>
      <dl className="grid border-b border-[#262626]" style={{ gridTemplateColumns: `repeat(${props.length}, minmax(0, 1fr))` }}>
        {props.map(([label, value], i) => (
          <div key={label} className={`grid min-w-0 content-start gap-1.5 border-[#262626] px-5 py-3.5 ${i < props.length - 1 ? 'border-e' : ''}`}>
            <dt className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/45 uppercase">{label}</dt>
            <dd className="truncate text-xs text-[#F5F3F0]/90">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  )
}

const Striped = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <div className={`flex min-h-0 flex-col ${className}`}>
    {children}
    <div aria-hidden className="h-6 shrink-0 border-x border-[#373737]" style={stripes} />
  </div>
)

// ---------- client: Create a new request ----------

/** A field as the create window draws it: label, helper line, then the box. */
function ReqField({ label, hint, children, className = '' }: { label: string; hint: string; children: ReactNode; className?: string }) {
  return (
    <div className={`relative grid gap-2 ${className}`}>
      <p className="text-xs/4 font-medium">{label}</p>
      <p className="text-[11px]/4 text-[#F5F3F0]/50">{hint}</p>
      {children}
    </div>
  )
}

const box = (focused: boolean) => `flex h-10 w-full min-w-0 items-center gap-2 border bg-[#141414] px-3 text-xs transition-colors duration-200 ${focused ? 'border-[#F5F3F0]/30' : 'border-[#2A2A2A]'}`

function CreateBody({ p, play }: { p: number; play: boolean }) {
  const reduce = useReducedMotion()
  const title = useTyped(TITLE, { play, ms: 42, delay: 250 })
  const brief = useTyped(BRIEF, { play, ms: 36, delay: 3400, unit: 'word' })
  const typingTitle = play && p < 1
  const pickOpen = p >= 1 && p < 3
  const picked = p >= 3
  const dateOpen = p >= 4 && p < 6
  const dated = p >= 5
  const briefOn = p >= 7 || !play
  const pop = { initial: reduce ? false : { opacity: 0, y: -4, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -4 }, transition: { duration: 0.18 } } as const

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#2A2A2A] px-6 py-5">
        <p className="mb-2.5 text-xs/4 font-medium">What kind of request is this?</p>
        <div className="grid grid-cols-2 gap-3">
          <Choice title="Plan request" note="Covered by your plan" checked />
          <Choice title="Custom project" note="Scoped and quoted separately" checked={false} />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 gap-6 px-6 py-5">
        <div className="w-[400px] shrink-0 space-y-4">
          <ReqField label="Request title *" hint="A short, clear name for this request.">
            <div className={box(typingTitle)}>
              <span className={`min-w-0 flex-1 truncate ${title ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/40'}`}>
                {title || (typingTitle ? '' : 'e.g. Homepage redesign or “Q2 Instagram ads”')}
                {typingTitle ? <Caret /> : null}
              </span>
            </div>
          </ReqField>

          <ReqField label="Activity type *" hint="Pick the activity that best fits. It helps us plan scope and delivery." className={pickOpen ? 'z-30' : 'z-10'}>
            <div className={box(pickOpen)}>
              <span className={`min-w-0 flex-1 truncate ${picked ? 'font-medium text-[#F5F3F0]' : 'text-[#F5F3F0]/40'}`}>{picked ? `[Product] ${ACTIVITY}` : 'Select'}</span>
              <Icon name="chevronDown" className="opacity-50" />
            </div>
            <AnimatePresence>
              {pickOpen ? (
                <motion.div key="pick" {...pop} className="absolute inset-x-0 top-full z-30 mt-1 border border-[#373737] bg-[#141414] p-1 shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
                  <p className="px-2.5 py-1 text-[9px] font-bold tracking-widest text-[#F5F3F0]/40 uppercase">Product</p>
                  {PRODUCT_TYPES.map((t) => {
                    const on = p >= 2 && t === ACTIVITY
                    return (
                      <div key={t} className={`flex h-8 items-center justify-between px-2.5 text-xs font-medium transition-colors duration-150 ${on ? 'bg-[#F5F3F0]/[0.08] text-[#F5F3F0]' : 'text-[#F5F3F0]/85'}`}>
                        {t}
                        {on ? <Icon name="check" size={13} /> : null}
                      </div>
                    )
                  })}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </ReqField>

          <ReqField label="Proposed timeline" hint="Your preferred delivery date. We'll confirm it or suggest another." className={dateOpen ? 'z-30' : 'z-10'}>
            <div className={`${box(dateOpen)} justify-between`}>
              <span className={dated ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/40'}>{dated ? 'Dec 18, 2026' : 'Select a date'}</span>
              <Icon name="chevronDown" className="opacity-50" />
            </div>
            <AnimatePresence>
              {dateOpen ? (
                // Radix flips the popover above the field when there's no room under it.
                <motion.div key="cal" {...pop} className="absolute start-0 bottom-[44px] z-30">
                  <Calendar month="December 2026" firstWeekday={2} days={31} today={5} selected={dated ? 18 : null} hovered={18} />
                </motion.div>
              ) : null}
            </AnimatePresence>
          </ReqField>

          <div className="grid gap-2">
            <p className="mb-2 text-xs/4 font-medium">Brand details</p>
            <div className="divide-y divide-[#212121] border border-[#2A2A2A]">
              {[
                ['Brand name', 'Enter brand name'],
                ['Brand guidelines', 'Link to brand guidelines'],
                ['Figma file', 'Link to the Figma file'],
                ['Website', 'www.example.com'],
              ].map(([l, ph]) => (
                <div key={l} className="grid h-[37px] grid-cols-[140px_minmax(0,1fr)]">
                  <span className="flex items-center border-e border-[#212121] bg-[#141414] px-3 text-[11px]/[14px] font-medium text-[#F5F3F0]/70">{l}</span>
                  <span className="flex items-center px-3 text-xs text-[#F5F3F0]/40">{ph}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-xs/4 font-medium">Project brief *</p>
          <p className="text-[11px]/4 text-[#F5F3F0]/50">Detailed contents, instructions, requirements, references and any constraints. If it helps, add target audience, sizes, messaging, brand notes and examples.</p>
          <div className={`flex min-h-0 flex-1 flex-col border bg-[#141414] transition-colors duration-200 ${briefOn && play ? 'border-[#F5F3F0]/30' : 'border-[#2A2A2A]'}`}>
            <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[#2A2A2A] px-2 text-[11px] text-[#F5F3F0]/55">
              {['↶', '↷'].map((g) => (
                <span key={g} className="inline-flex size-7 items-center justify-center text-sm">{g}</span>
              ))}
              <span className="mx-1 h-4 w-px bg-[#2A2A2A]" />
              <span className="inline-flex h-7 items-center gap-1 px-2">Normal <Icon name="chevronDown" size={12} className="opacity-50" /></span>
              <span className="mx-1 h-4 w-px bg-[#2A2A2A]" />
              <span className="inline-flex size-7 items-center justify-center font-bold">B</span>
              <span className="inline-flex size-7 items-center justify-center italic">I</span>
              <span className="inline-flex size-7 items-center justify-center underline">U</span>
              <span className="mx-1 h-4 w-px bg-[#2A2A2A]" />
              <span className="inline-flex size-7 items-center justify-center"><Icon name="link" size={13} /></span>
              <span className="inline-flex size-7 items-center justify-center"><Icon name="image" size={13} /></span>
            </div>
            <p className="min-h-0 flex-1 overflow-hidden p-3 text-xs/[20px] text-[#F5F3F0]/90">
              {brief ? brief : briefOn && play ? '' : <span className="text-[#F5F3F0]/40">Write the brief…</span>}
              {briefOn && play && brief.length < BRIEF.length ? <Caret /> : null}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function CreateFooter({ busy, onProceed }: { busy: boolean; onProceed?: () => void }) {
  return (
    <>
      <p className="text-[11px]/[14px] text-[#F5F3F0]/50">
        Having issues? Email <span className="text-[#F5F3F0]/70 underline underline-offset-2">support@teloa.xyz</span> or <span className="text-[#F5F3F0]/70 underline underline-offset-2">chat with us</span>.
      </p>
      <Button variant="primary" size="xl" state={busy ? 'disabled' : 'idle'} onClick={onProceed}>
        {busy ? 'Submitting...' : 'Proceed'}
      </Button>
    </>
  )
}

function Success() {
  return (
    <div className="mx-auto w-4/5 space-y-8 pt-10 pb-12">
      <div className="flex justify-center">
        <DoneArt />
      </div>
      <div className="space-y-3 text-center">
        <p className="text-xl font-normal tracking-[-0.62px] text-[#F5F3EF]">Request submitted successfully</p>
        <p className="text-[15px]/[22px] font-normal tracking-[-0.062em] text-balance text-[#F5F3EF]/70">We’re reviewing it now. We’ll message you here with any questions, and the status changes as the work moves along.</p>
      </div>
      <div className="flex justify-center">
        <Button variant="primary" size="lg">Create a new request</Button>
      </div>
    </div>
  )
}

// ---------- client: the request page ----------

const PLAN_ROWS = (spring: StatusKey, holiday: StatusKey): ListRow[] => [
  { title: HOLIDAY.title, meta: HOLIDAY.brief, status: holiday, date: 'Dec 5' },
  { title: TITLE, meta: BRIEF, status: spring, date: 'Dec 5' },
  ...BASE.filter((r) => r.kind === 'plan').map((r) => ({ title: r.title, meta: r.brief, status: r.status, date: r.date })),
]

/**
 * The client's thread. Like the app's MessageScroller ("last-anchor") it opens
 * on the top of the newest message, then scrolls down to its buttons; once
 * approved it follows the new status line to the bottom.
 */
function ClientThread({ approved, onApprove }: { approved: boolean; onApprove?: () => void }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const msg = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !msg.current) return
    const toBottom = () => el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
    if (approved || reduce) {
      el.scrollTop = el.scrollHeight
      const t = setTimeout(toBottom, 480)
      return () => clearTimeout(t)
    }
    el.scrollTop = msg.current.offsetTop - 14
    const t = setTimeout(toBottom, 1000)
    return () => clearTimeout(t)
  }, [approved, reduce])
  return (
    <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden">
      <div className="flex flex-col gap-4 px-6 py-4">
        <DayDivider label="Dec 5" />
        <StatusLine from="timeline_pending" to="in_progress" note="Due Dec 18" time="10:14 AM" />
        <StatusLine from="in_progress" to="in_review" time="4:52 PM" />
        <div ref={msg} className="shrink-0">
          <div className="flex flex-col items-start gap-1">
            <FileCard name={FILE.name} size={FILE.size} width={240} preview={<LandingShot />} />
            <Msg sender="Teloa Admin" time="4:52 PM" wide>
              New delivery: v1 — {FILE.name} (Final submission)
            </Msg>
          </div>
          <AnimatePresence initial={false}>
            {approved ? null : (
              <motion.div key="act" {...grow} className="overflow-hidden">
                <div className="mt-2 flex gap-2">
                  <span className="border border-[#262626] px-2.5 py-1 text-[9px] font-medium text-white/70">Request revision</span>
                  <button type="button" onClick={onApprove} className="cursor-pointer border border-[#D3D3D3] px-2.5 py-1 text-[9px] font-medium text-[#181818]" style={{ backgroundImage: GRADIENT }}>
                    Approve
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {approved ? (
            <motion.div key="done" {...grow} className="shrink-0 overflow-hidden">
              <StatusLine from="in_review" to="completed" time="5:05 PM" />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Holiday ad set stays Queued here: its promotion is the next step, on the dashboard. */
function ClientRequestPage({ scene, onApprove }: { scene: Scene; onApprove?: () => void }) {
  const approved = scene === 'approved'
  const rows = PLAN_ROWS(approved ? 'completed' : 'in_review', 'queued')
  const count = (s: StatusKey) => rows.filter((r) => r.status === s).length
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-6 pb-0">
      <PageHeading title="Plan requests" />
      <FilterStrip items={[['All', rows.length], ['In progress', count('in_progress')], ['Timeline pending', count('timeline_pending')], ['Queued', count('queued')], ['In review', count('in_review')], ['Overdue', 0]]} />
      <div className="flex min-h-0 flex-1 gap-4">
        <Striped className="w-[380px] shrink-0">
          <RequestList rows={rows} selected={TITLE} />
        </Striped>
        <Striped className="min-w-0 flex-1">
          <section className="flex min-h-0 min-w-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
            <DetailHead
              eyebrow="Plan request"
              status={<StatusTag status={approved ? 'completed' : 'in_review'} />}
              props={[
                ['Activity type', ACTIVITY],
                ['Submitted', 'Dec 5, 2026'],
                ['Due period', 'Dec 18'],
                ['Plan', 'Product'],
              ]}
            >
              <div className="grid gap-2 border-b border-[#262626] px-5 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/45 uppercase">Brief</p>
                  <span className="text-[11px] font-medium text-[#F5F3F0]/70">See more</span>
                </div>
                <p className="line-clamp-2 text-xs/[18px] text-[#F5F3F0]/70">{BRIEF}</p>
              </div>
            </DetailHead>
            <Tabs items={['Messages & activity', 'Project brief', 'Files']} active="Messages & activity" />
            <ClientThread approved={approved} onApprove={onApprove} />
            <Composer placeholder="Write a message…" locked={approved ? 'Messages are closed on completed requests' : null} />
          </section>
        </Striped>
      </div>
    </div>
  )
}

// ---------- admin: the plan request page ----------

const ExpandIcon = () => (
  <svg width={13} height={13} viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="square" aria-hidden="true" className="opacity-60">
    <path d="M8 2.5H10.5V5M10.5 2.5L7.5 5.5M5 10.5H2.5V8M2.5 10.5L5.5 7.5" />
  </svg>
)

function AdminRequestPage({ scene, p, api }: { scene: Scene; p: number; api: DemoApi }) {
  const pending = scene === 'timeline'
  const assigned = scene === 'review'
  const review = scene === 'review'
  const status: StatusKey = pending ? 'timeline_pending' : 'in_progress'
  const rows: ListRow[] = [
    ...(review ? [{ title: HOLIDAY.title, meta: `${CLIENT} · Unassigned`, status: 'queued' as StatusKey, date: 'Dec 22' }] : []),
    { title: TITLE, meta: `${CLIENT} · ${assigned ? WORKER_SHORT : 'Unassigned'}`, status, date: 'Dec 18' },
    { title: 'Investor deck refresh', meta: `${CLIENT} · ${WORKER_SHORT}`, status: 'in_progress', date: 'Dec 9' },
    { title: 'Mobile onboarding screens', meta: `${CLIENT} · ${WORKER_SHORT}`, status: 'completed', date: 'Nov 28' },
    { title: 'Pricing page update', meta: `${CLIENT} · ${WORKER_SHORT}`, status: 'completed', date: 'Nov 24' },
    { title: 'Newsletter template', meta: `${CLIENT} · ${WORKER_SHORT}`, status: 'completed', date: 'Nov 21' },
  ]
  const count = (s: StatusKey) => rows.filter((r) => r.status === s).length
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-6 pb-0">
      <PageHeading title="Plan requests" />
      <FilterStrip items={[['All', rows.length], ['Timeline pending', count('timeline_pending')], ['Queued', count('queued')], ['In progress', count('in_progress')], ['In review', 0], ['Change requested', 0], ['Overdue', 0]]} />
      <div className="flex min-h-0 flex-1 gap-4">
        <Striped className="w-[360px] shrink-0">
          <RequestList rows={rows} selected={TITLE} dense />
        </Striped>
        <Striped className="min-w-0 flex-1">
          <section className="flex min-h-0 min-w-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
            <DetailHead
              eyebrow={`Plan request · ${CLIENT}`}
              status={
                <span className="flex h-8 items-center gap-2 border border-[#373737] ps-2 pe-2">
                  <StatusTag status={status} />
                  <Icon name="chevronDown" size={13} className="opacity-50" />
                </span>
              }
              right={
                <span className="inline-flex h-8 items-center gap-2 border border-[#373737] px-3.5 text-xs font-medium">
                  <ExpandIcon />
                  Expand
                </span>
              }
              props={[
                ['Client', CLIENT],
                [
                  'Worker',
                  <span key="w" className="flex min-w-0 items-baseline gap-2">
                    <span className={assigned ? 'truncate' : 'text-[#F5F3F0]/50'}>{assigned ? WORKER_SHORT : 'Unassigned'}</span>
                    <button type="button" onClick={scene === 'started' ? () => api.go(6) : undefined} className={`text-[11px] font-normal text-[#F5F3F0]/45 underline-offset-2 ${scene === 'started' ? 'cursor-pointer hover:text-[#F5F3F0] hover:underline' : ''}`}>
                      {assigned ? 'Change' : 'Assign'}
                    </button>
                  </span>,
                ],
                ['Submitted', 'Dec 5, 2026'],
                ['Due', 'Dec 18'],
              ]}
            >
              <AnimatePresence initial={false}>
                {pending ? (
                  <motion.div key="tl" {...grow} className="overflow-hidden">
                    <div className="grid gap-3 border-b border-[#262626] px-5 py-4">
                      <div className="grid gap-1">
                        <p className="text-xs font-medium">Timeline needs your answer</p>
                        <p className="text-[11px] text-[#F5F3F0]/50">Date asked for: December 18, 2026. Approve it or suggest another date.</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 min-w-[180px] items-center justify-between gap-2 border border-[#373737] px-3.5 text-xs text-[#F5F3F0]/50">
                          Pick another date
                          <Icon name="chevronDown" size={13} className="opacity-50" />
                        </span>
                        <Button variant="light" onClick={() => api.go(5)}>
                          Approve client&apos;s date
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </DetailHead>
            <Tabs items={['Client thread', 'Internal thread', 'Project brief', 'Files']} active={review ? 'Files' : 'Client thread'} />
            {review ? (
              <AdminFiles api={api} />
            ) : (
              <>
                <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden px-6 py-5">
                  <DayDivider label="Dec 5" />
                  <EventLine time="10:02 AM">
                    <span className="font-medium text-white">{CLIENT_FULL}</span> created the request
                  </EventLine>
                  <AnimatePresence initial={false}>
                    {!pending && (scene !== 'started' || p >= 1) ? (
                      <motion.div key="st" {...grow} className="shrink-0 overflow-hidden">
                        <StatusLine from="timeline_pending" to="in_progress" note="Due Dec 18" time="10:14 AM" />
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
                <Composer placeholder={`Message ${CLIENT}…`} />
              </>
            )}
          </section>
        </Striped>
      </div>
    </div>
  )
}

/** The admin's Files tab: the worker's delivery waits here until it's cleared for the client. */
function AdminFiles({ api }: { api: DemoApi }) {
  return (
    <div className="min-h-0 flex-1 overflow-hidden p-5">
      <p className="mb-3 flex gap-2 text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/45 uppercase">
        Files and links <span>1</span>
      </p>
      <ul className="border border-[#262626]">
        <li className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2.5 py-3 ps-3.5 pe-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="size-10 shrink-0 overflow-hidden border border-[#262626]">
              <LandingShot />
            </span>
            <div className="grid min-w-0 flex-1 gap-1">
              <p className="truncate text-xs font-medium">{FILE.name}</p>
              <p className="text-[11px] text-[#F5F3F0]/45">v1 · PNG · {FILE.size} · {WORKER.name} · Dec 5</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <StatusTag status="final" size="sm" />
            <StatusTag status="pending_review" size="sm" />
          </div>
          <div className="flex w-full items-center justify-between gap-4 border-t border-[#1F1F1F] pt-2.5">
            <span className="flex items-center gap-2 text-[11px] text-white/70">
              <Box checked />
              This is the final submission
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="inline-flex h-[30px] items-center border border-[#262626] px-3 text-[11px] font-medium text-white/70">Request revision</span>
              <button type="button" onClick={() => api.go(11)} className="h-[30px] cursor-pointer border border-[#262626] bg-[#181818] px-3 text-[11px] font-medium text-white hover:bg-[#2a2a2a]">
                Approve for client
              </button>
            </span>
          </div>
        </li>
      </ul>
    </div>
  )
}

/** Assign request: the worker, a note, the email box. */
function AssignBody({ play }: { play: boolean }) {
  const note = useTyped(NOTE, { play, ms: 34, delay: 350 })
  const typing = play && note.length < NOTE.length
  return (
    <>
      <section className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-medium text-[#F5F3F0]/60">Worker</p>
          <span className="text-[11px] text-[#F5F3F0]/60">+ Invite worker</span>
        </div>
        <div className="flex min-h-[54px] items-center justify-between gap-4 border border-[#F5F3F0]/30 bg-[#181818] px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-3">
            <Box checked />
            <span className="grid min-w-0 gap-0.5">
              <span className="truncate text-xs font-medium text-[#F5F3F0]/95">{WORKER.name}</span>
              <span className="truncate text-[11px] text-[#F5F3F0]/45">{WORKER.specialty}</span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="grid justify-items-end gap-1">
              <SlotMeter used={1} limit={2} size="sm" />
              <span className="text-[10px] text-[#F5F3F0]/45">1 of 2 slots</span>
            </span>
            <StatusTag status="available" size="sm" />
          </span>
        </div>
      </section>
      <section className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-medium text-[#F5F3F0]/60">Note for the worker</p>
          <span className="text-[10px] text-[#F5F3F0]/40">Optional</span>
        </div>
        <div className={`min-h-20 w-full border bg-[#141414] px-3 py-2.5 text-xs/[18px] transition-colors ${typing ? 'border-[#F5F3F0]/30' : 'border-[#373737]'}`}>
          {note ? <span className="text-[#F5F3F0]">{note}</span> : typing ? null : <span className="text-[#F5F3F0]/40">Anything they should know before they start…</span>}
          {typing ? <Caret /> : null}
        </div>
      </section>
      <span className="flex w-fit items-center gap-2.5 text-xs text-[#F5F3F0]/80">
        <Box checked size={14.4} />
        Email {WORKER_FIRST} about this request
      </span>
    </>
  )
}

// ---------- worker ----------

function WorkerStat({ label, value, note, art, wide }: { label: string; value: number; note?: string; art: string; wide?: boolean }) {
  return (
    <div className="relative flex min-h-[120px] flex-col gap-2.5 overflow-hidden bg-[#141414] p-[18px_20px]">
      <p className="text-[11px]/[14px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase">{label}</p>
      <Num value={value} className="relative z-10 text-[40px]/[44px] font-medium" />
      {note ? <p className={`relative z-10 text-xs text-[#F5F3F0]/50 ${wide ? '' : 'max-w-[calc(100%-92px)]'}`}>{note}</p> : null}
      <img src={`/demos/teloa/worker-${art}.svg`} alt="" className={wide ? 'pointer-events-none absolute right-[-3px] bottom-[3px] h-[74px] w-[138px]' : 'pointer-events-none absolute right-0 bottom-0 h-[83px] w-[116px]'} />
    </div>
  )
}

function TaskRow({ title, meta, due, fresh, onClick }: { title: string; meta: string; due: string; fresh?: boolean; onClick?: () => void }) {
  return (
    <motion.div
      onClick={onClick}
      initial={fresh ? { backgroundColor: 'rgba(245,243,240,0.12)' } : false}
      animate={{ backgroundColor: fresh ? 'rgba(245,243,240,0.03)' : 'rgba(245,243,240,0)' }}
      transition={{ duration: 1.6, delay: 0.3 }}
      className={`flex items-center justify-between gap-3 border-b border-[#262626] px-4 py-3.5 last:border-b-0 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <span className="grid min-w-0 gap-1">
        <span className="truncate text-xs font-medium text-[#F5F3F0]/[0.92]">{title}</span>
        <span className="truncate text-[11px] text-[#F5F3F0]/45">{meta}</span>
      </span>
      <span className="flex shrink-0 items-center gap-4">
        <span className="text-[11px] text-[#F5F3F0]/55">{due}</span>
        <StatusTag status="in_progress" size="sm" />
        <Icon name="chevronRight" size={13} className="opacity-40" />
      </span>
    </motion.div>
  )
}

function WorkerDashboard({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-6">
      <div className="flex items-end justify-between gap-2">
        <p className="text-[28px]/[36px] font-medium tracking-[-0.07em]">Good day, {WORKER_FIRST}</p>
        <p className="text-xs text-[#F5F3F0]/45">{WORKSPACE.today}</p>
      </div>
      <section className="grid shrink-0 grid-cols-5 gap-px border border-[#373737] bg-[#373737]">
        <WorkerStat label="Active" value={2} note="of 2 slots" art="active" wide />
        <WorkerStat label="Due today" value={0} art="due-today" />
        <WorkerStat label="Waiting on feedback" value={0} note="With admin or client" art="waiting" />
        <WorkerStat label="Overdue" value={0} art="overdue" />
        <WorkerStat label="Done this week" value={2} art="done" />
      </section>
      <div className="flex min-h-0 flex-1 items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Panel label={<span className="flex items-center gap-2.5">Today&apos;s focus <span className="font-normal tracking-normal normal-case text-[#F5F3F0]/40">Sorted by due date</span></span>}>
            <TaskRow title="Investor deck refresh" meta={`${CLIENT_FULL} · Marketing`} due="Dec 9" />
            <TaskRow title={TITLE} meta={`${CLIENT_FULL} · Product · ${NOTE}`} due="Dec 18" fresh onClick={onOpen} />
          </Panel>
          <Panel label={<span className="flex items-center gap-2.5">Up next <span className="font-normal tracking-normal normal-case text-[#F5F3F0]/40">Assigned, not started</span></span>}>
            <div className="grid justify-items-center gap-1 px-6 py-7 text-center">
              <p className="text-[13px] font-medium">Nothing up next</p>
              <p className="text-xs text-[#F5F3F0]/50">New tasks your admin assigns you will show here.</p>
            </div>
          </Panel>
        </div>
        <div className="flex w-[384px] shrink-0 flex-col gap-4">
          <Panel label="Your capacity">
            <div className="grid gap-2.5 p-4">
              <p className="flex items-baseline gap-2">
                <Num value={2} className="text-[36px]/[47px] font-medium" />
                <span className="text-xs text-[#F5F3F0]/55">of 2 slots in use</span>
              </p>
              <span className="flex gap-[3px]">
                {[0, 1].map((i) => (
                  <span key={i} className="h-1.5 flex-1 bg-[#4ADE80]/45" />
                ))}
              </span>
              <p className="text-[11px]/4 text-[#F5F3F0]/50">You&apos;re full for now. Your admin sets your slots.</p>
            </div>
          </Panel>
          <Panel
            label={
              <span className="flex items-center gap-2">
                Recent activity
                <span className="inline-flex items-center border border-[#FFE38F]/[0.07] bg-[#FFE38F]/5 px-1.5 py-0.5 text-[10px]/[13px] font-medium tracking-[0.04em] text-[#F2E4B9] uppercase">1 NEW</span>
              </span>
            }
          >
            <p className="px-4 pt-2.5 pb-1 text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50">DEC 5</p>
            <div className="flex items-start justify-between gap-4 border-b border-[#FFE5BF]/10 bg-[#F5F3F0]/[0.04] px-4 py-3">
              <p className="min-w-0 flex-1 text-xs/5 text-[#F5F3F0]/80">
                You&apos;ve been assigned to <span className="font-medium text-[#F5F3F0]">{TITLE}</span>
              </p>
              <time className="shrink-0 pt-px text-[11px] font-medium text-[#F5F3F0]/60">10:16 AM</time>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

function WorkerTask({ onUpload }: { onUpload?: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-6">
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <p className="text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase">Plan request · {CLIENT_FULL}</p>
          <p className="truncate text-2xl/[31px] font-medium tracking-[-0.05em]">{TITLE}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-8 items-center border border-[#373737] px-1.5">
            <StatusTag status="in_progress" />
          </span>
          <Button variant="light" icon="upload" onClick={onUpload}>
            Upload delivery
          </Button>
        </div>
      </div>
      <dl className="grid shrink-0 grid-cols-4 border border-[#373737] bg-[#171717]">
        {[
          ['Client', CLIENT_FULL],
          ['Type', `Plan · ${ACTIVITY}`],
          ['Due', 'Dec 18, 2026'],
          ['Submitted', 'Dec 5, 2026'],
        ].map(([l, v], i) => (
          <div key={l} className={`grid gap-1.5 px-5 py-3 ${i ? 'border-s border-[#373737]' : ''}`}>
            <dt className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">{l}</dt>
            <dd className="truncate text-xs text-[#F5F3F0]/90">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex min-h-0 flex-1 gap-4">
        <section className="flex min-w-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
          <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#262626] bg-[#141414] px-5">
            <p className="text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase">Brief</p>
            <span className="text-[11px] text-[#F5F3F0]/40">From the client · read only</span>
          </header>
          <div className="grid gap-2 border-b border-[#1F1F1F] px-5 py-4">
            <p className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">Note from Teloa Admin</p>
            <p className="text-xs leading-relaxed text-[#F5F3F0]/85">{NOTE}</p>
          </div>
          <p className="border-b border-[#1F1F1F] px-5 py-4 text-xs/[20px] text-[#F5F3F0]/85">{BRIEF}</p>
          <div className="grid gap-2 border-b border-[#1F1F1F] px-5 py-4">
            <p className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">References</p>
            <p className="text-[11px] text-[#F5F3F0]/40">None shared</p>
          </div>
        </section>
        <section className="flex w-[460px] shrink-0 flex-col overflow-hidden border border-[#373737] bg-[#0E0E0E]">
          <Tabs items={['Internal thread', 'Files', 'Activity']} active="Internal thread" />
          <p className="mx-5 mt-4 flex shrink-0 items-center gap-2 border border-[#262626] px-3 py-2 text-[11px] text-[#F5F3F0]/50">
            <Icon name="lock" size={11} className="opacity-70" />
            Only you and your admin see this thread.
          </p>
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden p-5">
            <DayDivider label="Dec 5" />
            <StatusLine from="timeline_pending" to="in_progress" note="Due Dec 18" time="10:14 AM" />
            <EventLine time="10:16 AM">
              <span className="font-medium text-white">Teloa Admin</span> assigned this to <span className="text-white">you</span>
            </EventLine>
          </div>
          <Composer placeholder="Message your admin…" />
        </section>
      </div>
    </div>
  )
}

/** Upload delivery: a file lands, a note, Mark as final delivery. */
function UploadBody({ p, play }: { p: number; play: boolean }) {
  const reduce = useReducedMotion()
  const note = useTyped(UPLOAD_NOTE, { play, ms: 26, delay: 1050 })
  const dragging = p === 1
  const added = p >= 2
  const final = p >= 3
  const typing = play && added && note.length < UPLOAD_NOTE.length
  const label = 'text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/60 uppercase'
  return (
    <>
      <div className={`relative flex flex-col items-center justify-center gap-1.5 border border-dashed px-4 py-7 text-center transition-colors duration-200 ${dragging ? 'border-[#F5F3F0]/50 bg-white/[0.04]' : 'border-[#4A4A4A]'}`}>
        <Icon name="upload" size={14.4} className="mb-1 text-[#F5F3F0]/70" />
        <span className="text-xs font-medium">Drop files here or browse</span>
        <span className="text-[11px] text-[#F5F3F0]/45">Images, PDFs, videos, documents. Up to 2 GB each.</span>
        <AnimatePresence>
          {play && p >= 1 && p < 2 && !reduce ? (
            <motion.div
              key="ghost"
              className="pointer-events-none absolute top-1/2 left-1/2 w-[120px] border border-[#3D3D3D] bg-[#1A1A1A] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
              initial={{ x: 140, y: -150, rotate: 8, opacity: 0, scale: 1.05 }}
              animate={{ x: -60, y: -46, rotate: -4, opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6, y: 0, transition: { duration: 0.25 } }}
              transition={{ type: 'spring', stiffness: 160, damping: 20 }}
            >
              <div className="aspect-[4/3] w-full overflow-hidden"><LandingShot /></div>
              <p className="mt-1 truncate text-[9px] text-[#E5E5E5]">{FILE.name}</p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {added ? (
          <motion.div key="items" {...grow} className="overflow-hidden">
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <p className={label}>Items</p>
                <p className="text-[11px] text-[#F5F3F0]/40">1 ready</p>
              </div>
              <div className="flex items-center gap-3 border border-[#373737] bg-[#141414] px-2.5 py-2">
                <span className="flex size-8 shrink-0 items-center justify-center border border-[#373737] bg-[#0E0E0E] text-[#F5F3F0]/60"><Icon name="image" size={13} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs">{FILE.name}</p>
                  <p className="text-[11px] text-[#F5F3F0]/45">{FILE.size}</p>
                </div>
                <span className="inline-flex size-7 items-center justify-center text-[#F5F3F0]/45"><Icon name="x" size={13} /></span>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <p className={label}>Add links</p>
          <p className="text-[11px] text-[#F5F3F0]/40">Paste one or more</p>
        </div>
        <div className="flex gap-2">
          <div className="flex h-10 min-w-0 flex-1 items-center gap-2 border border-[#373737] bg-[#141414] px-3">
            <Icon name="link" size={13} className="text-[#F5F3F0]/40" />
            <span className="text-xs text-[#F5F3F0]/40">https://…</span>
          </div>
          <span className="inline-flex h-10 items-center border border-[#373737] px-4 text-xs font-medium opacity-50">Add</span>
        </div>
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <p className={label}>Note for the admin</p>
          <p className="text-[11px] text-[#F5F3F0]/40">Optional</p>
        </div>
        <div className={`min-h-20 w-full border bg-[#141414] px-3 py-2.5 text-xs/[18px] transition-colors ${typing ? 'border-[#F5F3F0]/30' : 'border-[#373737]'}`}>
          {note ? <span className="text-[#F5F3F0]">{note}</span> : typing ? null : <span className="text-[#F5F3F0]/40">What changed, what to look at…</span>}
          {typing ? <Caret /> : null}
        </div>
      </div>
      <span className="flex items-center gap-2.5 text-xs text-[#F5F3F0]/80">
        <Box checked={final} size={14.4} />
        Mark as final delivery
      </span>
    </>
  )
}

// ---------- the screen ----------

function Screen({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const { scene } = state
  const p = usePhase(scene, PHASES[scene] ?? NONE)
  const surface = SURFACE[scene]
  const pickTab = (s: Surface) => api.go(FIRST[s])

  // client dashboard data for this moment
  const slotIn = scene === 'slot' && p >= 1
  let rows = BASE
  let activity = EARLIER
  let newCount = 1
  if (slotIn) rows = [SPRING, ...BASE]
  if (scene === 'promoted') {
    // Inertia shows the copy it loaded ahead (PRELOAD_CACHE) at once, then the fresh one.
    const fresh = p >= 1
    rows = [withStatus(HOLIDAY, fresh ? 'timeline_pending' : 'queued'), withStatus(SPRING, fresh ? 'completed' : 'in_review'), ...BASE]
    activity = [{ day: 'DEC 5', items: fresh ? [UNQUEUED, ...TODAY] : TODAY }, ...EARLIER]
    newCount = fresh ? 3 : 2
  }

  let page: ShellPage = 'dashboard'
  let trail: string | undefined
  let body: ReactNode = null
  let overlay: ReactNode = null
  let actions: ReactNode = null

  if (surface === 'client') {
    if (scene === 'delivered' || scene === 'approved') {
      page = 'plan-requests'
      body = <ClientRequestPage scene={scene} onApprove={scene === 'delivered' ? () => api.go(12) : undefined} />
    } else {
      body = <ClientDashboard rows={rows} stats={countStats(rows)} activity={activity} newCount={newCount} highlight={scene === 'promoted' && p >= 1 ? HOLIDAY.title : null} />
    }
    const creating = scene === 'create' || (scene === 'sent' && p < 1)
    overlay = (
      <>
        <Modal
          open={creating}
          variant="request"
          title="Create a new request"
          hint={scene === 'create' && p >= 4 ? (p >= 5 ? 'Draft saved' : 'Saving draft...') : scene === 'sent' ? 'Draft saved' : 'Draft saves once an activity type is picked'}
          width={1000}
          height={720}
          footer={<CreateFooter busy={scene === 'sent'} onProceed={scene === 'create' ? () => api.go(2) : undefined} />}
        >
          <CreateBody p={scene === 'create' ? p : 99} play={scene === 'create'} />
        </Modal>
        <Modal open={scene === 'sent' && p >= 1} variant="request" title="Create a new request" width={691}>
          <Success />
        </Modal>
      </>
    )
  } else if (surface === 'admin') {
    page = 'plan-requests'
    body = <AdminRequestPage scene={scene} p={p} api={api} />
    actions = <Button variant="light">+ Create request</Button>
    overlay = (
      <>
        <Modal
          open={scene === 'assign'}
          title="Assign request"
          subtitle={TITLE}
          footer={
            <>
              <span className="truncate text-[11px] text-[#F5F3F0]/45">Due Dec 18</span>
              <span className="flex shrink-0 items-center gap-2">
                <Button size="lg">Cancel</Button>
                <Button variant="light" size="lg" onClick={() => api.go(7)}>
                  Assign to {WORKER_FIRST}
                </Button>
              </span>
            </>
          }
        >
          <AssignBody play={scene === 'assign'} />
        </Modal>
        <Toast message="Timeline approved successfully." show={scene === 'started' && p >= 1} />
      </>
    )
  } else {
    if (scene === 'worker') {
      body = <WorkerDashboard onOpen={() => api.go(8)} />
    } else {
      page = 'tasks'
      trail = TITLE
      body = <WorkerTask onUpload={scene === 'task' ? () => api.go(9) : undefined} />
    }
    overlay = (
      <Modal
        open={scene === 'upload'}
        title="Upload delivery"
        subtitle={TITLE}
        footer={
          <>
            <p className="text-[11px] text-[#F5F3F0]/45">Goes to your admin first</p>
            <span className="flex items-center gap-2">
              <Button size="lg">Cancel</Button>
              <Button variant="light" size="lg" icon="upload" state={p >= 2 ? 'idle' : 'disabled'} onClick={() => api.go(10)}>
                Upload
              </Button>
            </span>
          </>
        }
      >
        <UploadBody p={p} play={scene === 'upload'} />
      </Modal>
    )
  }

  const pageKey = `${surface}:${page}`
  return (
    <div className="relative bg-[#1A1A1A]" style={{ width: W, height: H }}>
      <TabStrip surface={surface} path={PATH[scene]} onPick={pickTab} />
      <div className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ top: TAB_H }}>
        <AnimatePresence initial={false}>
          <motion.div
            key={surface}
            className="absolute inset-0"
            initial={reduce ? false : { opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <AppShell
              surface={surface}
              page={page}
              trail={trail}
              height={APP_H}
              actions={actions}
              overlay={overlay}
              workerSlots={{ used: 2, total: 2 }}
              hover={scene === 'dash' ? 'new-request' : null}
              onAction={(t) => (t === 'new-request' ? api.go(1) : undefined)}
              onNav={(to) => (surface === 'client' ? api.go(to === 'dashboard' ? 13 : 11) : api.go(FIRST[surface]))}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={pageKey} className="flex min-h-0 flex-1 flex-col" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.3, ease: EASE }}>
                  {body}
                </motion.div>
              </AnimatePresence>
            </AppShell>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

// ---------- the script ----------

/** The whole window on desktop; `x` steers the phone, which sees about 44% of the width (canvas %). */
const WHOLE = (x: number, y = 50) => ({ scale: 1, at: { x, y } })

const STEPS: DemoStep<State>[] = [
  {
    label: 'Kally’s client dashboard: one of its two plan slots is in use, so a new plan request won’t have to queue.',
    state: { scene: 'dash' },
    cursor: { x: 91.3, y: 8 },
    zoom: WHOLE(36),
    hold: 1700,
  },
  {
    label: 'Create a new request: a title, an activity type, a proposed date and a brief. The draft saves as you go.',
    state: { scene: 'create' },
    click: true,
    zoom: WHOLE(35),
    hold: 4600,
  },
  {
    label: 'Proceed sends it, and the window says what happens next: the team reviews it and replies on the request.',
    state: { scene: 'sent' },
    cursor: { x: 84.8, y: 93.5 },
    click: true,
    zoom: WHOLE(50),
    hold: 2400,
  },
  {
    label: 'The request lands as Timeline pending and takes the second plan slot: 2 of 2 in use.',
    state: { scene: 'slot' },
    cursor: { x: 73.7, y: 29.6 },
    click: true,
    zoom: { scale: 1.55, at: { x: 46, y: 38 } }, phone: { x: 42.2, y: 45 },
    hold: 2300,
  },
  {
    label: 'In the admin app the same request waits on its date: approve the client’s date or suggest another.',
    state: { scene: 'timeline' },
    cursor: { x: 78.5, y: 54 },
    zoom: WHOLE(69),
    hold: 2300,
  },
  {
    label: 'Approving the date starts the work: Timeline pending becomes In progress, with no separate Assigned step.',
    state: { scene: 'started' },
    cursor: { x: 71.1, y: 53.4 },
    click: true,
    zoom: { scale: 1.5, at: { x: 69, y: 30 } },
    hold: 2100,
  },
  {
    label: 'The admin picks a worker with a free slot and adds a note; the worker gets an email about it.',
    state: { scene: 'assign' },
    cursor: { x: 69.4, y: 41.5 },
    click: true,
    zoom: WHOLE(50),
    hold: 2300,
  },
  {
    label: 'In the worker app it sits in Today’s focus, sorted by due date. Tunde is now full: 2 of 2 slots.',
    state: { scene: 'worker' },
    cursor: { x: 65.8, y: 73 },
    click: true,
    zoom: WHOLE(42),
    hold: 2100,
  },
  {
    label: 'The task page: the client’s brief read only, the admin’s note, and a thread with the admin alone.',
    state: { scene: 'task' },
    cursor: { x: 30, y: 56.5 },
    click: true,
    zoom: WHOLE(40.5),
    hold: 1900,
  },
  {
    label: 'Upload delivery: the file goes in, a note for the admin, and Mark as final delivery is ticked.',
    state: { scene: 'upload' },
    cursor: { x: 92.8, y: 19.2 },
    click: true,
    zoom: WHOLE(50),
    hold: 2900,
  },
  {
    label: 'Deliveries go to the admin first. It waits as Pending review until it’s approved for the client.',
    state: { scene: 'review' },
    cursor: { x: 67, y: 85.6 },
    click: true,
    zoom: { scale: 1.55, at: { x: 67.5, y: 42 } }, phone: { x: 74.5, y: 62 }, zoomAfter: true,
    hold: 2400,
  },
  {
    label: 'Approved as final, it reaches the client’s thread and the request moves to In review.',
    state: { scene: 'delivered' },
    cursor: { x: 90.7, y: 64.3 },
    click: true,
    zoom: WHOLE(72.6),
    hold: 2400,
  },
  {
    label: 'The client approves the final delivery: the request is Completed and its thread closes.',
    state: { scene: 'approved' },
    cursor: { x: 62.6, y: 87.6 },
    click: true,
    zoom: { scale: 1.5, at: { x: 75, y: 60 } },
    hold: 2000,
  },
  {
    label: 'The freed slot goes to the oldest queued request: Holiday ad set moves up to Timeline pending on its own.',
    state: { scene: 'promoted' },
    cursor: { x: 8.9, y: 15.5 },
    click: true,
    zoom: { scale: 1.45, at: { x: 45, y: 42 } }, phone: { x: 42.2, y: 50 }, zoomAfter: true,
    hold: 3000,
  },
]

export default function TeloaRequestFlowDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Teloa: one request, three apps"
      frame="browser"
      canvas={{ w: W, h: H }}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
