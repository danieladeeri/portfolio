'use client'

/* eslint-disable @next/next/no-img-element -- small local SVGs inside a scaled demo canvas */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react'

import { geistMono, serif } from './fonts'

/*
 * Teloa's client, admin and worker apps for the case-study demos, drawn with
 * the app's own look: dark, square corners, 1px lines, Geist Mono.
 *
 * The app's root font size is 90% (1rem = 14.4px), so TeloaRoot sets the sizes
 * Tailwind reads (spacing, text-xs…) to match: `px-4` here is the app's px-4.
 * Drawn for a 1280×800 canvas. No `layout` animations: the stage scales the
 * canvas with CSS, which throws layout measurements off.
 */

// ---------- tokens ----------

export const TELOA = {
  bg: '#0E0E0E', panel: '#141414', raised: '#171717', sidebar: '#181818', panel2: '#1F1F1F', panel3: '#232323',
  line: '#373737', lineSoft: '#262626', lineModal: '#2A2A2A', text: '#F5F3F0', green: '#4ADE80',
} as const

/** Primary buttons and headline text fill (and its hover). */
export const GRADIENT = 'linear-gradient(120.79deg, #ffffff 23.78%, #a4a3a1 62.06%)'
export const GRADIENT_ALT = 'linear-gradient(120.79deg, #a4a3a1 23.78%, #ffffff 62.06%)'
/** The silver outline under Ask Teloa's moving metal edge. */
export const SILVER_LINE = 'linear-gradient(180deg, #FFFFFF 0%, #8C8C8C 45%, #D9D9D9 75%, #FFFFFF 100%)'
/** The app's teloa-stripes hatch (3px lines every 14px). */
export const stripes: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(to right, rgb(40 40 40 / 0.5) 0 3px, transparent 3px 14px)',
}

const appScale = { '--spacing': '3.6px', '--text-xs': '10.8px', '--text-sm': '12.6px', '--text-base': '14.4px', '--text-lg': '16.2px', '--text-xl': '18px', '--text-2xl': '21.6px' } as CSSProperties

const EASE_PANEL = [0.32, 0.72, 0, 1] as const
const EASE_OUT = [0.22, 1, 0.36, 1] as const

/** Status names and colours, exactly as the app has them. */
export const STATUS = {
  draft: { label: 'Draft', color: '#A3A3A3' }, queued: { label: 'Queued', color: '#C4B5FD' },
  timeline_pending: { label: 'Timeline pending', color: '#8B8BF5' }, quote_pending: { label: 'Quote pending', color: '#ED75FF' },
  quote_sent: { label: 'Quote sent', color: '#60A5FA' }, change_requested: { label: 'Change requested', color: '#FDBA74' },
  awaiting_payment: { label: 'Awaiting payment', color: '#FFE293' }, assigned: { label: 'Assigned', color: '#A5B4FC' },
  in_progress: { label: 'In progress', color: '#FF8A3D' }, in_review: { label: 'In review', color: '#FFC933' },
  completed: { label: 'Completed', color: '#4ADE80' }, final: { label: 'Final', color: '#4ADE80' }, overdue: { label: 'Overdue', color: '#F87171' },
  // deliveries
  pending_review: { label: 'Pending review', color: '#FFC933' }, approved_admin: { label: 'Awaiting client', color: '#A3A3A3' },
  approved_client: { label: 'Approved', color: '#4ADE80' }, revision_requested: { label: 'Revision requested', color: '#FDBA74' },
  // other words in the same colours
  paid: { label: 'Paid', color: '#4ADE80' }, unpaid: { label: 'Unpaid', color: '#F87171' }, active: { label: 'Active', color: '#4ADE80' },
  invited: { label: 'Invited', color: '#C4B5FD' }, available: { label: 'Available', color: '#4ADE80' }, busy: { label: 'Busy', color: '#FF8A3D' },
} as const

export type StatusKey = keyof typeof STATUS
export type Surface = 'client' | 'admin' | 'worker'

export const HOSTS: Record<Surface, string> = { client: 'app.teloa.xyz', admin: 'admin.teloa.xyz', worker: 'worker.teloa.xyz' }
/** "app.teloa.xyz/plan-requests", for the browser frame. */
export const surfaceUrl = (surface: Surface, path = 'dashboard') => `${HOSTS[surface]}/${path}`

// ---------- sample data (the website replica's, which follows the app's rules) ----------

export const WORKSPACE = {
  name: 'Kally Workspace',
  initials: 'KW',
  brand: 'Kally',
  user: { name: 'John Okafor', first: 'John', initials: 'JO', email: 'john@kally.xyz', role: 'Admin' },
  /** Full-Stack, as the sample asks for both Product and Marketing work. */
  plan: { name: 'Full-Stack Plan', price: '$3,999 / month', limit: 2, renews: 'Dec 24, 2026' },
  greeting: "Good day, let's get it!",
  today: 'Saturday, Dec 5',
} as const

/** Teloa's in-house worker in the worker app (sample). */
export const WORKER = { name: 'Tunde Adeyemi', first: 'Tunde', initials: 'TA', specialty: 'Product designer' } as const
/** How the worker app labels the client, who is never named there. */
/** Who the client talks to: always the team, never a named worker. */
export const ADMIN = { name: 'Teloa Admin', initials: 'TA' } as const

/** The seeded Marketing request types (ActivityTypeSeeder); every other plan type is Product. */
const MARKETING_TYPES = new Set([
  'Logo Design', 'Branding & Visual Identity', 'Brand Identity (Full System)', 'Icon Sets', 'Illustration Design', 'Product Launching Video', 'Motion Graphics',
  'Digital Ads & Social Media', 'Marketing Materials', 'Email Templates', 'Presentation Design', 'Pitch Deck', 'Pitches & Presentations', 'Print Design', 'eBook & Digital Reports',
])
/** The service a plan request type belongs to, as the dashboard's Type column names it (DashboardDesignRequestResource). */
export const serviceOf = (activityType: string): 'Product' | 'Marketing' => (MARKETING_TYPES.has(activityType) ? 'Marketing' : 'Product')

/** `type` is the Type column: the request type's service, or Custom. */
export type TeloaRequest = { title: string; kind: 'plan' | 'custom'; type: 'Product' | 'Marketing' | 'Custom'; activityType: string; submitted: string; date: string; brief: string; status: StatusKey }

const req = (title: string, kind: 'plan' | 'custom', activityType: string, day: number, brief: string, status: StatusKey): TeloaRequest => ({
  title, kind, type: kind === 'plan' ? serviceOf(activityType) : 'Custom', activityType, submitted: `Nov ${day}, 2026`, date: `Nov ${day}`, brief, status,
})

/** The replica's requests, newest first: two plan slots in use, a third plan request queued. */
export const REQUESTS: TeloaRequest[] = [
  req('AI audio visualizer app', 'custom', 'Custom Development', 25, 'Visuals that react to live sound', 'in_progress'),
  req('Investor deck refresh', 'plan', 'Presentation Design', 24, 'Refresh the seed deck', 'in_progress'),
  req('Mobile onboarding screens', 'plan', 'Mobile App Designs', 24, 'Five onboarding screens', 'in_review'),
  req('Holiday ad set', 'plan', 'Digital Ads & Social Media', 23, 'Six ads for the winter sale', 'queued'),
  req('Brand refresh for Nomadyn', 'custom', 'Branding', 21, 'New logo, colours and type', 'quote_sent'),
  req('Pricing page update', 'plan', 'Website Designs', 19, 'New plan table and FAQ', 'completed'),
  req('Newsletter template', 'plan', 'Email Templates', 18, 'Monthly product email', 'completed'),
  req('Event poster series', 'plan', 'Print Design', 15, 'Three posters for the meetup', 'completed'),
  req('Product explainer video', 'custom', 'Motion / video / UGC', 12, 'A 60-second launch video', 'completed'),
  req('Help centre illustrations', 'plan', 'Illustration Design', 10, 'Eight spot drawings', 'completed'),
]

export type ActivityEntry = { before?: string; request: string; after?: string; time: string; unread?: boolean }

export const ACTIVITY: { day: string; items: ActivityEntry[] }[] = [
  {
    day: 'NOV 25',
    items: [
      { before: 'You got a new message from Teloa Admin regarding', request: 'AI audio visualizer app', time: '1:00 PM', unread: true },
      { request: 'Mobile onboarding screens', after: 'moved from In Progress to In Review', time: '11:24 AM', unread: true },
      { before: 'A deliverable for your project', request: 'Mobile onboarding screens', after: 'has just landed. Approve the work or request a revision.', time: '11:20 AM' },
    ],
  },
  { day: 'NOV 23', items: [{ request: 'Holiday ad set', after: 'is queued. It starts when a plan slot frees up.', time: '4:50 PM' }] },
]

export const MESSAGES = [
  { request: 'AI audio visualizer app', text: 'First direction is up in the Files tab', time: '1:00 PM' },
  { request: 'Mobile onboarding screens', text: 'New delivery: v2 onboarding-flow.png', time: '11:20 AM' },
  { request: 'Investor deck refresh', text: 'Thank you, the cover works', time: 'Yesterday' },
]

/** The activity line the app writes when a delivery reaches the client. */
export const deliveryLanded = (title: string) => `A deliverable for your project ${title} has just landed. Approve the work or request a revision.`

// ---------- hooks ----------

/**
 * Types `text` out while `play` is true (a character or a word at a time,
 * `ms` apart plus up to `jitter`), starting over when `text` or `play`
 * changes. The whole text when `play` is false or motion is reduced.
 */
export function useTyped(text: string, { play = true, ms = 45, jitter = 0, delay = 0, unit = 'char' }: { play?: boolean; ms?: number; jitter?: number; delay?: number; unit?: 'char' | 'word' } = {}) {
  const reduce = useReducedMotion()
  const parts = useMemo(() => (unit === 'word' ? (text.match(/\S+\s*/g) ?? []) : Array.from(text)), [text, unit])
  const [run, setRun] = useState({ text, play, n: 0 })
  if (run.text !== text || run.play !== play) setRun({ text, play, n: 0 })
  useEffect(() => {
    if (!play || reduce) return
    let n = 0
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      n += 1
      setRun((r) => ({ ...r, n }))
      if (n < parts.length) t = setTimeout(tick, ms + Math.random() * jitter)
    }
    t = setTimeout(tick, delay + ms)
    return () => clearTimeout(t)
  }, [parts, play, reduce, ms, jitter, delay])
  if (!play || reduce) return text
  return parts.slice(0, run.text === text ? run.n : 0).join('')
}

// ---------- icons ----------

const R18 = 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z'
const C10 = 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0'

/** lucide's icons (24 grid, 2px round), as the app uses them. */
const LUCIDE = {
  settings: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  chevronDown: 'm6 9 6 6 6-6',
  chevronLeft: 'm15 18-6-6 6-6',
  chevronRight: 'm9 18 6-6-6-6',
  chevronsUpDown: 'm7 15 5 5 5-5M7 9l5-5 5 5',
  panelLeft: `${R18}M9 3v18`,
  panelRightClose: `${R18}M15 3v18M8 9l3 3-3 3`,
  plus: 'M5 12h14M12 5v14',
  clock: `${C10}M12 6v6l4 2`,
  x: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  arrowRight: 'M5 12h14m-7-7 7 7-7 7',
  arrowUp: 'm5 12 7-7 7 7M12 19V5',
  arrowUpRight: 'M7 7h10v10M7 17 17 7',
  external: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  paperclip: 'M13.234 20.252 21 12.3M16 6l-8.414 8.586a2 2 0 0 0 0 2.828 2 2 0 0 0 2.828 0l8.414-8.586a4 4 0 0 0 0-5.656 4 4 0 0 0-5.656 0l-8.415 8.585a6 6 0 1 0 8.486 8.486',
  smile: `${C10}M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01`,
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  image: `${R18}M11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0m10 6-3.086-3.086a2 2 0 0 0-2.828 0L6 21`,
  file: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4',
  fileText: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8',
  lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 11V7a5 5 0 0 1 10 0v4',
  filter: 'M3 6h18M7 12h10M10 18h4',
  search: 'M21 21l-4.340-4.340M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  zoomIn: 'M21 21l-4.35-4.35M11 8v6M8 11h6M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  zoomOut: 'M21 21l-4.35-4.35M8 11h6M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  maximize: 'M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3',
  message: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  trash: 'M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6',
  send: 'M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11zM21.854 2.147l-10.94 10.939',
}

const SQUIRCLE = (x: number, y: number) =>
  `M${x + 0.14} ${y + 4.47}c-.14-.34-.14-.78-.14-1.65s0-1.31.14-1.66a2 2 0 0 1 1.01-1.01c.35-.14.79-.14 1.66-.14s1.31 0 1.65.14a2 2 0 0 1 1.02 1.01c.14.35.14.79.14 1.66s0 1.31-.14 1.65a2 2 0 0 1-1.02 1.02c-.34.14-.78.14-1.65.14s-1.31 0-1.66-.14a2 2 0 0 1-1.01-1.02Z`

/** The sidebar's own 18px icons (client: rounded; admin and worker: boxy). */
const APP_ICONS = {
  dashboard: [SQUIRCLE(10.125, 10.125), SQUIRCLE(10.125, 2.25), SQUIRCLE(2.25, 10.125), SQUIRCLE(2.25, 2.25)].join(''),
  request: 'M1.5 10.5c0-2.1 0-3.16.5-3.92a3 3 0 0 1 .83-.83c.76-.5 1.81-.5 3.92-.5h4.5c2.1 0 3.16 0 3.92.5a3 3 0 0 1 .83.83c.5.76.5 1.81.5 3.92s0 3.16-.5 3.92a3 3 0 0 1-.83.83c-.76.5-1.81.5-3.92.5h-4.5c-2.1 0-3.16 0-3.92-.5a3 3 0 0 1-.83-.83c-.5-.76-.5-1.81-.5-3.92ZM12 5.25c0-1.41 0-2.12-.44-2.56-.44-.44-1.15-.44-2.56-.44s-2.12 0-2.56.44C6 3.13 6 3.84 6 5.25M4.5 8.25l.49.15a14.3 14.3 0 0 0 8.02 0l.49-.15M9 9v1.5',
  grid: 'M2.25 2.25H7.5V7.5H2.25ZM10.5 2.25H15.75V7.5H10.5ZM2.25 10.5H7.5V15.75H2.25ZM10.5 10.5H15.75V15.75H10.5Z',
  brief: 'M1.5 5.25H16.5V15.75H1.5V5.25ZM12 5.25V2.25H6V5.25',
  users: 'M12 15.75v-1.5a3 3 0 0 0-3-3H4.5a3 3 0 0 0-3 3v1.5M9.75 5.25a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM16.5 15.75v-1.5a3 3 0 0 0-2.25-2.9M12 2.35a3 3 0 0 1 0 5.81',
  building: 'M4.5 16.5V1.5H13.5V16.5H4.5ZM4.5 9H1.5V16.5H4.5M13.5 6.75H16.5V16.5H13.5M7.5 4.5H10.5M7.5 7.5H10.5M7.5 10.5H10.5M7.5 13.5H10.5',
  chart: 'M2.25 2.25V15.75H15.75M13.5 12.75V6.75M9.75 12.75V3.75M6 12.75V10.5',
  doc: 'M11.25 1.5H3.75V16.5H14.25V4.5L11.25 1.5ZM10.5 1.5V5.25H14.25M6.75 9.75H11.25M6.75 12.75H11.25',
  waitlist: 'M16.5 9a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM9 4.5V9l3 1.5',
  tasks: 'M6.75 8.25L9 10.5L16.5 3M15.75 9V15.75H2.25V2.25H12',
  sliders: 'M3 15.75V10.5M3 7.5V2.25M9 15.75V9M9 6V2.25M15 15.75V12M15 9V2.25M0.75 10.5H5.25M6.75 6H11.25M12.75 12H17.25',
}

export type IconName = keyof typeof LUCIDE | keyof typeof APP_ICONS

export function Icon({ name, size = 16, className = '', strokeWidth }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  const app = name in APP_ICONS
  return (
    <svg width={size} height={size} viewBox={app ? '0 0 18 18' : '0 0 24 24'} fill="none" stroke="currentColor" strokeWidth={strokeWidth ?? (app ? 1.2 : 2)} strokeLinecap={app ? 'square' : 'round'} strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={app ? APP_ICONS[name as keyof typeof APP_ICONS] : LUCIDE[name as keyof typeof LUCIDE]} />
    </svg>
  )
}

// ---------- small parts ----------

/** The app's root: Geist Mono, the dark page, the app's type scale. For a Teloa screen drawn without AppShell. */
export function TeloaRoot({ width = 1280, height = 800, className = '', style, children }: { width?: number; height?: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`${geistMono.className} relative overflow-hidden bg-[#0E0E0E] text-left text-[#F5F3F0] select-none ${className}`} style={{ ...appScale, width, height, letterSpacing: '-0.03em', lineHeight: 1.5, ...style }}>
      {children}
    </div>
  )
}

/** The status tag: the word at 75%, on a 5% box with a ~7% line. A change in place pops and rings once. */
export function StatusTag({ status, size = 'md', label, className = '' }: { status: StatusKey; size?: 'sm' | 'md'; label?: string; className?: string }) {
  const reduce = useReducedMotion()
  const [first] = useState(status)
  const changed = !reduce && status !== first
  const { label: name, color } = STATUS[status]
  return (
    <motion.span
      key={status}
      initial={changed ? { opacity: 0, scale: 0.86 } : false}
      animate={changed ? { opacity: 1, scale: 1, boxShadow: [`0 0 0 0px ${color}66`, `0 0 0 7px ${color}00`] } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.45, ease: EASE_OUT, boxShadow: { duration: 1 } }}
      className={`inline-flex items-center border font-medium whitespace-nowrap ${size === 'sm' ? 'px-1.5 py-px text-[10px]/4' : 'px-2 py-0.5 text-[11px]/4'} ${className}`}
      style={{ color: `${color}BF`, backgroundColor: `${color}0D`, borderColor: `${color}12` }}
    >
      {label ?? name}
    </motion.span>
  )
}

/** A key cap (⌘J, /) in the app's own font. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center border border-[#373737] px-1 text-[11px] text-[#F5F3F0]/60" style={{ fontFamily: 'inherit' }}>{children}</kbd>
  )
}

/** A number that rolls to its new value. */
export function Num({ value, className = '' }: { value: number | string; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <span className={`relative inline-flex overflow-hidden ${className}`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={String(value)} initial={reduce ? false : { y: '70%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={reduce ? undefined : { y: '-70%', opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** One bar per plan slot, green (#4ADE80 at 45%) in use, grey open. `lg`: the dashboard meter (`phone`: its thinner bars); `sm`/`xs`: the worker's SlotBars. */
export function SlotMeter({ used, limit = 2, size = 'lg' }: { used: number; limit?: number; size?: 'lg' | 'phone' | 'sm' | 'xs' }) {
  const wide = size === 'lg' || size === 'phone'
  return (
    <span role="meter" aria-label="Active request slots in use" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className={wide ? 'flex w-full max-w-[180px] gap-1' : 'flex gap-[3px]'}>
      {Array.from({ length: limit }, (_, i) => (
        <motion.span
          key={i}
          className={size === 'phone' ? 'h-2.5 max-w-[28px] flex-1' : size === 'lg' ? 'h-[22px] max-w-[33px] flex-1' : `h-1.5 ${size === 'sm' ? 'w-3.5' : 'w-2.5'}`}
          initial={false}
          animate={{ backgroundColor: i < used ? 'rgba(74,222,128,0.45)' : 'rgba(68,68,68,0.45)', boxShadow: i < used ? '0 0 10px rgba(74,222,128,0.18)' : '0 0 0px rgba(74,222,128,0)' }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        />
      ))}
    </span>
  )
}

/** The small uppercase chip: PLAN, 2 NEW, the app badge. */
export function Chip({ children, tone = 'plain', className = '' }: { children: ReactNode; tone?: 'plain' | 'new'; className?: string }) {
  return (
    <span className={`inline-flex items-center border px-1.5 text-[10px]/[13px] font-medium tracking-[0.04em] whitespace-nowrap uppercase ${tone === 'new' ? 'border-[#FFE38F]/[0.07] bg-[#FFE38F]/5 py-0.5 text-[#F2E4B9]' : 'border-[#373737] bg-white/5 text-[#F5F3F0]/70'} ${className}`}>
      {children}
    </span>
  )
}

export type ButtonState = 'idle' | 'hover' | 'pressed' | 'busy' | 'done' | 'disabled'

/**
 * `primary`: the white→grey gradient (+ New request, Proceed). `light`: flat
 * #F5F3F0 (modal actions, Approve client's date). `outline`: the boxy
 * secondary. `ghost`: no box. `state` shows hover/press, a spinner with
 * `busyLabel`, or a check that draws itself once done.
 */
export function Button({ children, variant = 'outline', size = 'md', state = 'idle', icon, busyLabel, onClick, className = '' }: { children: ReactNode; variant?: 'primary' | 'light' | 'outline' | 'ghost'; size?: 'sm' | 'md' | 'lg' | 'xl'; state?: ButtonState; icon?: IconName; busyLabel?: string; onClick?: () => void; className?: string }) {
  const reduce = useReducedMotion()
  const lit = state === 'hover' || state === 'pressed'
  const dark = variant === 'primary' || variant === 'light'
  const box = { sm: 'h-7 px-2.5 text-[11px]', md: 'h-8 px-4 text-xs', lg: 'h-9 px-4 text-xs', xl: 'h-10 px-5 text-xs' }[size]
  const look = { primary: '', light: lit ? 'bg-white' : 'bg-[#F5F3F0]', outline: `border border-white/15 ${state === 'pressed' ? 'bg-white/10' : lit ? 'bg-white/5' : 'bg-[#0E0E0E]'}`, ghost: lit ? 'bg-white/5' : '' }[variant]
  return (
    <motion.button
      type="button"
      onClick={onClick}
      tabIndex={onClick ? 0 : -1}
      animate={{ scale: state === 'pressed' && !reduce ? 0.96 : 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={`relative inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors duration-200 ${box} ${look} ${dark ? 'text-[#181818]' : 'text-[#F5F3F0]'} ${state === 'disabled' ? 'opacity-50' : ''} ${onClick ? 'cursor-pointer' : 'cursor-default'} ${className}`}
      style={variant === 'primary' ? { backgroundImage: lit ? GRADIENT_ALT : GRADIENT } : undefined}
    >
      {state === 'done' ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-label="Done">
          <motion.path d="M20 6 9 17l-5-5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: EASE_OUT }} />
        </svg>
      ) : (
        <>
          {state === 'busy' ? <span className={`size-3 animate-spin rounded-full border ${dark ? 'border-[#181818]/25 border-t-[#181818]' : 'border-white/20 border-t-white/80'}`} /> : icon ? <Icon name={icon} size={14} /> : null}
          {state === 'busy' && busyLabel ? busyLabel : children}
        </>
      )}
    </motion.button>
  )
}

/** Initials in a square (no round avatars in Teloa). `dark`: workspace box; `light`: the top-bar account box. */
export function Avatar({ name, initials, size = 32, tone = 'dark' }: { name?: string; initials?: string; size?: number; tone?: 'dark' | 'light' }) {
  const words = (name ?? '').trim().split(/\s+/)
  const text = initials ?? (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0]?.[0] ?? '')).toUpperCase()
  return (
    <span className={`inline-flex shrink-0 items-center justify-center border font-medium ${tone === 'dark' ? 'border-[#2E2E2E] bg-[#222222] text-[#F5F3F0]/70' : 'border-[#373737] bg-[#181818] text-[#F5F3F0]'}`} style={{ width: size, height: size, fontSize: size > 30 ? 11 : 10 }}>
      {text}
    </span>
  )
}

/** A boxy section with the #141414 header strip and uppercase label; `withStripes` adds the hatch band under it. */
export function Panel({ label, count, right, children, className = '', bodyClassName = '', headerHeight = 'h-12', withStripes = false, style }: { label?: ReactNode; count?: ReactNode; right?: ReactNode; children?: ReactNode; className?: string; bodyClassName?: string; headerHeight?: string; withStripes?: boolean; style?: CSSProperties }) {
  return (
    <div className={`flex min-h-0 min-w-0 flex-col ${className}`} style={style}>
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden border border-[#373737] bg-[#0E0E0E]">
        {label !== undefined ? (
          <header className={`flex ${headerHeight} shrink-0 items-center justify-between gap-3 border-b border-[#373737] bg-[#141414] px-4`}>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="tracking-[0.06em] text-[#F5F3F0]/50 uppercase">{label}</span>
              {count !== undefined ? <span className="font-normal text-[#F5F3F0]/35">{count}</span> : null}
            </div>
            {right}
          </header>
        ) : null}
        <div className={`min-h-0 flex-1 overflow-hidden ${bodyClassName}`}>{children}</div>
      </section>
      {withStripes ? <div aria-hidden className="h-6 shrink-0 border-x border-[#373737]" style={stripes} /> : null}
    </div>
  )
}

export type StatArt = 'active' | 'custom' | 'in-progress' | 'timeline-pending' | 'in-review'

/** One stats-strip cell: label, big rolling number, the app's line drawing in the corner. */
export function StatCard({ label, value, art, plan, children, hovered }: { label: string; value?: number | string; art?: StatArt; plan?: boolean; children?: ReactNode; hovered?: boolean }) {
  return (
    <div className={`relative flex min-h-[120px] flex-col gap-2.5 overflow-hidden p-[18px_20px] transition-colors duration-200 ${hovered ? 'bg-[#181818]' : 'bg-[#141414]'}`}>
      <div className="flex items-center gap-2">
        <p className="text-[11px]/4 font-medium tracking-[0.06em] whitespace-nowrap text-[#F5F3F0]/50 uppercase">{label}</p>
        {plan ? <Chip>PLAN</Chip> : null}
      </div>
      {value !== undefined ? <Num value={value} className="relative z-10 text-[40px]/[44px] font-medium" /> : null}
      {children}
      {art ? <img src={`/demos/teloa/stat-${art}.svg`} alt="" className={`pointer-events-none absolute ${art === 'active' ? 'right-[-3px] bottom-[3px] h-[74px] w-[141px]' : 'right-0 bottom-0 h-[83px] w-[116px]'}`} /> : null}
    </div>
  )
}

/** The client dashboard's strip: Active requests (count/limit, PLAN, slot meter), Custom requests, In progress, Timeline pending, In review. */
export function StatsStrip({ active, limit = 2, custom, inProgress, timelinePending, inReview, hovered }: { active: number; limit?: number; custom: number; inProgress: number; timelinePending: number; inReview: number; hovered?: StatArt | null }) {
  return (
    <section className="grid shrink-0 grid-cols-5 gap-px border border-[#373737] bg-[#373737]">
      <StatCard label="Active requests" plan art="active" hovered={hovered === 'active'}>
        <div className="relative z-10 space-y-2.5">
          <p className="flex text-[40px]/[44px] font-medium">
            <Num value={active} />/{limit}
          </p>
          <SlotMeter used={active} limit={limit} />
        </div>
      </StatCard>
      <StatCard label="Custom requests" value={custom} art="custom" hovered={hovered === 'custom'} />
      <StatCard label="In progress" value={inProgress} art="in-progress" hovered={hovered === 'in-progress'} />
      <StatCard label="Timeline pending" value={timelinePending} art="timeline-pending" hovered={hovered === 'timeline-pending'} />
      <StatCard label="In review" value={inReview} art="in-review" hovered={hovered === 'in-review'} />
    </section>
  )
}

const TABLE_COLS = 'grid grid-cols-[minmax(0,1fr)_84px_112px_128px_44px] items-center'

/**
 * The dashboard's Requests table (title, type, submitted, status, open). A new
 * row grows in from 0 height with a soft flash; a row whose status changes
 * re-tags in place; `highlight` keeps a row lit.
 */
export function RequestsTable({ rows, hovered, highlight, onOpen, total, pagination = true }: { rows: TeloaRequest[]; hovered?: string | null; highlight?: string | null; onOpen?: (title: string) => void; total?: number; pagination?: boolean }) {
  const reduce = useReducedMotion()
  const count = total ?? 20
  return (
    <Panel
      label="Requests"
      count={count}
      className="h-full"
      headerHeight="h-14"
      bodyClassName="flex flex-col"
      right={
        <span className="inline-flex size-8 items-center justify-center border border-[#373737] text-[#F5F3F0]/60"><Icon name="filter" /></span>
      }
    >
      <div className={`${TABLE_COLS} h-9 shrink-0 border-b border-[#262626] bg-[#141414] text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase`}>
        <span className="ps-4">Request title</span>
        <span>Type</span>
        <span>Submitted</span>
        <span>Status</span>
        <span />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {rows.map((r) => {
            const lit = highlight === r.title ? 'rgba(245,243,240,0.06)' : hovered === r.title ? 'rgba(245,243,240,0.025)' : 'rgba(245,243,240,0)'
            return (
              <motion.div
                key={r.title}
                initial={reduce ? false : { height: 0, opacity: 0, backgroundColor: 'rgba(245,243,240,0.12)' }}
                animate={{ height: 48, opacity: 1, backgroundColor: lit }}
                exit={reduce ? undefined : { height: 0, opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE_OUT, backgroundColor: { duration: 0.9 } }}
                onClick={onOpen ? () => onOpen(r.title) : undefined}
                className={`${TABLE_COLS} overflow-hidden border-b border-[#262626] ${onOpen ? 'cursor-pointer' : ''}`}
              >
                <span className="truncate ps-4 pe-4 text-[13px]">{r.title}</span>
                <span className="truncate text-xs text-[#F5F3F0]/70">{r.kind === 'plan' ? serviceOf(r.activityType) : 'Custom'}</span>
                <span className="text-xs whitespace-nowrap text-[#F5F3F0]/70">{r.submitted}</span>
                <span><StatusTag status={r.status} /></span>
                <span className={`flex size-7 items-center justify-center border border-[#373737] transition-colors ${hovered === r.title ? 'bg-white/5 text-[#F5F3F0]' : 'text-[#F5F3F0]/70'}`}><Icon name="arrowUpRight" /></span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
      {pagination ? (
        <nav className="flex min-h-[52px] shrink-0 items-center justify-between gap-3 border-t border-[#373737] px-4 py-2.5">
          <p className="text-xs text-[#F5F3F0]/50">Showing 1–{Math.min(10, count)} of {count}</p>
          <div className="flex items-center gap-2">
            {['Back', '1', '2', 'Next'].map((l) => (
              <span key={l} className={`inline-flex h-8 min-w-8 items-center justify-center border border-[#373737] px-3 text-xs font-medium ${l === '1' ? 'bg-white/[0.08]' : l === 'Back' ? 'text-[#F5F3F0]/35' : 'text-[#F5F3F0]/70'}`}>
                {l}
              </span>
            ))}
          </div>
        </nav>
      ) : null}
    </Panel>
  )
}

/** A Recent activity row: the request title bright, the rest at 80%, time on the right; unread rows lit. */
export function ActivityItem({ entry, hovered }: { entry: ActivityEntry; hovered?: boolean }) {
  return (
    <motion.div initial={false} animate={{ backgroundColor: entry.unread ? 'rgba(245,243,240,0.04)' : hovered ? 'rgba(245,243,240,0.025)' : 'rgba(245,243,240,0)' }} className={`flex items-start justify-between gap-4 border-b px-4 py-3 ${entry.unread ? 'border-[#FFE5BF]/10' : 'border-[#262626]'}`}>
      <p className="min-w-0 flex-1 text-xs/5 text-[#F5F3F0]/80">
        {entry.before ? `${entry.before} ` : null}
        <span className="font-medium text-[#F5F3F0]">{entry.request}</span>
        {entry.after ? ` ${entry.after}` : null}
      </p>
      <time className="shrink-0 pt-px text-[11px] font-medium whitespace-nowrap text-[#F5F3F0]/60">{entry.time}</time>
    </motion.div>
  )
}

/**
 * The whole client dashboard (greeting and date, stats strip, Requests table,
 * Recent activity and Messages, the hatch bands), for AppShell's children.
 * Drive it with `rows`/`stats`/`activity`; new rows and entries animate in.
 */
export function ClientDashboard({ rows = REQUESTS, stats = { active: 2, custom: 3, inProgress: 2, timelinePending: 0, inReview: 1 }, activity = ACTIVITY, newCount = 2, hovered, highlight, onOpen }: { rows?: TeloaRequest[]; stats?: { active: number; custom: number; inProgress: number; timelinePending: number; inReview: number }; activity?: { day: string; items: ActivityEntry[] }[]; newCount?: number; hovered?: string | null; highlight?: string | null; onOpen?: (title: string) => void }) {
  const reduce = useReducedMotion()
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden ps-4 pe-2.5 pt-6">
      <div className="flex items-end justify-between gap-2">
        <p className="text-[28px]/[32px] font-medium tracking-[-0.07em]">{WORKSPACE.greeting}</p>
        <p className="text-xs text-[#F5F3F0]/50">{WORKSPACE.today}</p>
      </div>
      <StatsStrip {...stats} hovered={hovered as StatArt | null | undefined} />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_330px] gap-4">
        <RequestsTable rows={rows} hovered={hovered} highlight={highlight} onOpen={onOpen} />
        <div className="flex min-h-0 flex-col gap-4">
          <Panel
            label={
              <span className="flex items-center gap-2">
                Recent activity
                {newCount ? (
                  <Chip tone="new">
                    <Num value={newCount} />
                    &nbsp;NEW
                  </Chip>
                ) : null}
              </span>
            }
            className="min-h-0 flex-1"
            right={<span className="text-xs font-medium text-[#F5F3F0]/70">See all</span>}
          >
            {activity.map((g) => (
              <div key={g.day}>
                <p className="px-4 pt-2.5 pb-1 text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50">{g.day}</p>
                <ul>
                  <AnimatePresence initial={false}>
                    {g.items.map((e) => (
                      <motion.li key={e.request + e.time} initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={{ duration: 0.45, ease: EASE_OUT }} className="overflow-hidden">
                        <ActivityItem entry={e} hovered={hovered === e.request} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            ))}
          </Panel>
          <Panel label="Messages" className="shrink-0" right={<span className="text-xs font-medium text-[#F5F3F0]/70">See all</span>}>
            <ul>
              {MESSAGES.map((m) => (
                <li key={m.request} className="flex items-start justify-between gap-4 border-b border-[#262626] px-4 py-3">
                  <span className="grid min-w-0 gap-1">
                    <span className="truncate text-[13px] text-[#F5F3F0]/80">{m.request}</span>
                    <span className="truncate text-xs text-[#F5F3F0]/45">{m.text}</span>
                  </span>
                  <time className="shrink-0 text-[11px] text-[#F5F3F0]/40">{m.time}</time>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      <div className="-mt-4 grid shrink-0 grid-cols-[minmax(0,1fr)_330px] gap-4">
        <div className="h-6 border-x border-[#373737]" style={stripes} />
        <div className="h-6 border-x border-[#373737]" style={stripes} />
      </div>
    </div>
  )
}

/** A row in the Plan / Custom requests list (title, brief, status, date). */
export function RequestListItem({ request, active, hovered, onClick }: { request: Pick<TeloaRequest, 'title' | 'brief' | 'status' | 'date'>; active?: boolean; hovered?: boolean; onClick?: () => void }) {
  return (
    <li onClick={onClick} className={`flex items-start justify-between gap-4 border-b border-[#262626] px-4 py-3.5 transition-colors duration-200 ${active ? 'bg-[#F5F3F0]/[0.06]' : hovered ? 'bg-[#F5F3F0]/[0.025]' : ''} ${onClick ? 'cursor-pointer' : ''}`}>
      <span className="grid min-w-0 gap-1">
        <span className={`truncate text-[13px] font-medium ${active ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/90'}`}>{request.title}</span>
        <span className="truncate text-xs text-[#F5F3F0]/50">{request.brief}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-2">
        <StatusTag status={request.status} />
        <span className="text-[11px] text-[#F5F3F0]/45">{request.date}</span>
      </span>
    </li>
  )
}

/** A boxy segmented strip: the status filters ([label, count]) or the Settings tabs (labels). */
export function Segmented({ items, active, onPick, hovered }: { items: (string | [string, number])[]; active: string; onPick?: (label: string) => void; hovered?: string | null }) {
  return (
    <div className="inline-flex w-fit shrink-0 border border-[#373737]">
      {items.map((it, i) => {
        const [label, n] = Array.isArray(it) ? it : [it, undefined]
        const on = label === active
        return (
          <span key={label} onClick={onPick ? () => onPick(label) : undefined} className={`flex h-9 items-center gap-2 px-3.5 text-xs whitespace-nowrap transition-colors duration-200 ${i ? 'border-s border-[#373737]' : ''} ${on ? 'bg-[#F5F3F0]/[0.06] font-medium text-[#F5F3F0]' : hovered === label ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/60'} ${onPick ? 'cursor-pointer' : ''}`}>
            {label}
            {n !== undefined ? <span className={`text-[11px] font-normal ${on ? 'text-[#F5F3F0]/60' : 'text-[#F5F3F0]/35'}`}>{n}</span> : null}
          </span>
        )
      })}
    </div>
  )
}

/** A request's detail tabs, e.g. ['Messages & activity', 'Project brief', 'Files']. */
export function Tabs({ items, active, onPick, hovered }: { items: string[]; active: string; onPick?: (label: string) => void; hovered?: string | null }) {
  return (
    <div className="flex shrink-0 bg-[#171717]">
      {items.map((label, i) => (
        <span key={label} onClick={onPick ? () => onPick(label) : undefined} className={`flex h-10 flex-1 items-center justify-center border-[#373737] text-xs whitespace-nowrap transition-colors duration-200 ${i ? 'border-s' : ''} ${label === active ? 'bg-[#0E0E0E] font-medium text-[#F5F3F0]' : `border-b bg-[#171717] ${hovered === label ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/50'}`} ${onPick ? 'cursor-pointer' : ''}`}>
          {label}
        </span>
      ))}
    </div>
  )
}

/** Thread pieces: a day divider, a status change line, a message bubble. */
export function DayDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-[10px] text-[#F5F3F0]/40">
      <span className="h-px flex-1 bg-[#222222]" />
      {label}
      <span className="h-px flex-1 bg-[#222222]" />
    </div>
  )
}

export function StatusChange({ from, to, time }: { from: StatusKey; to: StatusKey; time?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
      <div className="inline-flex items-center gap-x-1.5 text-[11px]">
        <StatusTag status={from} size="sm" />
        <span className="text-[#F5F3F0]/35">→</span>
        <StatusTag status={to} size="sm" />
      </div>
      {time ? <time className="text-[10px] text-[#F5F3F0]/30">{time}</time> : null}
    </div>
  )
}

export function Bubble({ from, children, time }: { from: 'you' | 'teloa'; children: ReactNode; time?: string }) {
  const mine = from === 'you'
  return (
    <div className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
      <div className={`max-w-[70%] border border-[#373737] px-3.5 py-2.5 text-xs/[18px] text-[#F5F3F0]/90 ${mine ? 'bg-[#F5F3F0]/[0.06]' : 'bg-[#141414]'}`}>{children}</div>
      {time ? <span className="text-[10px] text-[#F5F3F0]/35">{mine ? time : `Teloa · ${time}`}</span> : null}
    </div>
  )
}

export type FileKind = 'image' | 'deck' | 'doc' | 'video'

/** A file's preview: a plain filled icon for its type on the dark box (the replica keeps sample work neutral). */
export function FilePreview({ kind, small = false }: { kind: FileKind; small?: boolean }) {
  const paths: Record<FileKind, [string, string]> = {
    image: ['M2 4h20v16H2z', 'M10.4 9a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0M5 17l4.2-5.2 3 3.6 2.6-3.1L19 17z'],
    doc: ['M5 2h10l4 4v16H5z', 'M15 2v4h4zM8 10.5h8v1.4H8zM8 13.5h8v1.4H8zM8 16.5h5.5v1.4H8z'],
    video: ['M2 4h20v16H2z', 'M10 8.5v7l6-3.5z'],
    deck: ['M2 3h20v13H2zM11 16h2v3.4h-2zM7 19.4h10V21H7z', 'M6.2 12.6h2.3V9.4H6.2zM10.85 12.6h2.3V6.4h-2.3zM15.5 12.6h2.3V8.2h-2.3z'],
  }
  return (
    <div className="flex size-full items-center justify-center bg-[#121212]">
      <svg viewBox="0 0 24 24" aria-hidden="true" className={small ? 'size-6' : 'size-16'}>
        <path d={paths[kind][0]} fill="#F5F3F0" fillOpacity="0.3" />
        <path d={paths[kind][1]} fill="#121212" />
      </svg>
    </div>
  )
}

/**
 * The file card in a request thread: 4:3 preview, name and
 * size, the comment count and "Open to comment". `preview` draws your own
 * picture in the box.
 */
export function FileCard({ name, size, kind = 'image', comments = 0, preview, hideComments, hovered, width = 260, onClick }: { name: string; size: string; kind?: FileKind; comments?: number; preview?: ReactNode; hideComments?: boolean; hovered?: boolean; width?: number; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`overflow-hidden border bg-[#1A1A1A] p-2.5 transition-colors duration-200 ${hovered ? 'border-[#3D3D3D]' : 'border-[#2D2D2D]'} ${onClick ? 'cursor-pointer' : ''}`} style={{ width }}>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#121212]">{preview ?? <FilePreview kind={kind} />}</div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[#E5E5E5]">{name}</p>
        <span className="shrink-0 text-[10px] text-[#8E8E8E]">{size}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-[#262626] pt-2">
        {hideComments ? (
          <span />
        ) : (
          <span className={`inline-flex items-center border px-1.5 py-0.5 text-[10px]/[13px] font-medium tracking-[0.04em] uppercase ${comments > 0 ? 'border-[#FFE38F]/[0.07] bg-[#FFE38F]/5 text-[#F2E4B9]' : 'border-white/[0.06] bg-white/[0.03] text-[#F5F2F0]/50'}`}>
            <Num value={comments} />
            &nbsp;{comments === 1 ? 'Comment' : 'Comments'}
          </span>
        )}
        <span className="px-2 py-1 text-[10px] font-medium text-[#D1D1D1] underline underline-offset-2">{hideComments ? 'View file' : 'Open to comment'}</span>
      </div>
    </div>
  )
}

/** A blinking text caret. */
export function Caret() {
  const reduce = useReducedMotion()
  return <motion.span className="ms-px inline-block h-3.5 w-px translate-y-0.5 bg-[#F5F3F0]" animate={reduce ? undefined : { opacity: [1, 1, 0, 0] }} transition={{ duration: 1, repeat: Infinity, times: [0, 0.5, 0.5, 1] }} />
}

/**
 * A form field as the boxy windows draw it: label (+ " *"), helper line, then
 * the h-10 #141414 box. `focused` lights the line and shows a caret; `chevron`
 * makes it a select or date button; `rows` makes it a textarea. `tone`:
 * `request` (client create window, #2A2A2A line, 12px label) or `staff`
 * (admin/worker windows, #373737 line, 11px label at 60%).
 */
export function Field({ label, required, hint, value, placeholder, focused, chevron, icon, rows, className = '', tone = 'request' }: { label?: string; required?: boolean; hint?: string; value?: ReactNode; placeholder?: string; focused?: boolean; chevron?: boolean; icon?: IconName; rows?: number; className?: string; tone?: 'request' | 'staff' }) {
  const empty = value === undefined || value === ''
  return (
    <div className={`grid gap-2 ${className}`}>
      {label ? <p className={tone === 'staff' ? 'text-[11px] font-medium text-[#F5F3F0]/60' : 'text-xs/4 font-medium'}>{`${label}${required ? ' *' : ''}`}</p> : null}
      {hint ? <p className="text-[11px]/4 text-[#F5F3F0]/50">{hint}</p> : null}
      <div className={`flex w-full min-w-0 gap-2 border bg-[#141414] px-3 text-xs transition-colors duration-200 ${rows ? 'items-start py-2.5 leading-[18px]' : 'h-10 items-center'} ${focused ? 'border-[#F5F3F0]/30' : tone === 'staff' ? 'border-[#373737]' : 'border-[#2A2A2A]'}`} style={rows ? { minHeight: rows * 18 + 20 } : undefined}>
        {icon ? <Icon name={icon} size={14} className="text-[#F5F3F0]/40" /> : null}
        <span className={`min-w-0 flex-1 ${rows ? 'whitespace-pre-wrap' : 'truncate'} ${empty ? 'text-[#F5F3F0]/40' : 'text-[#F5F3F0]'}`}>
          {empty && focused ? <Caret /> : null}
          {empty ? placeholder : value}
          {!empty && focused ? <Caret /> : null}
        </span>
        {chevron ? <Icon name="chevronDown" className="opacity-50" /> : null}
      </div>
    </div>
  )
}

/** The square checkbox (Mark as final delivery, Notify the worker via email). */
export function Checkbox({ checked, label, className = '' }: { checked: boolean; label: ReactNode; className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 text-xs text-[#F5F3F0]/80 ${className}`}>
      <span className={`inline-flex size-4 shrink-0 items-center justify-center border transition-colors duration-200 ${checked ? 'border-[#F5F3F0] bg-[#F5F3F0]' : 'border-white/25'}`}>
        <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="#181818" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <motion.path d="M20 6 9 17l-5-5" initial={false} animate={{ pathLength: checked ? 1 : 0 }} transition={{ duration: 0.3 }} />
        </svg>
      </span>
      {label}
    </span>
  )
}

/** One boxy radio choice (Plan request / Custom project): words left, a square that fills in on the right. */
export function Choice({ title, note, checked, hovered, onClick }: { title: string; note: string; checked: boolean; hovered?: boolean; onClick?: () => void }) {
  return (
    <span onClick={onClick} className={`flex items-center justify-between gap-4 border px-5 py-[11px] transition-colors duration-200 ${checked ? 'border-[#F5F3F0]/45 bg-[#262626] text-[#F5F3F0]' : `bg-[#141414] ${hovered ? 'border-[#F5F3F0]/30 text-[#F5F3F0]' : 'border-[#2E2E2E] text-[#F5F3F0]/80'}`} ${onClick ? 'cursor-pointer' : ''}`}>
      <span className="grid min-w-0 gap-1">
        <span className="text-[15px]/[18px] font-medium">{title}</span>
        <span className="text-[11px]/[14px] text-[#F5F3F0]/60">{note}</span>
      </span>
      <span className="flex size-[18px] shrink-0 items-center justify-center border border-[#F5F3F0]/30">
        <motion.span className="size-2 bg-[#F5F3F0]" initial={false} animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.4 }} transition={{ duration: 0.2 }} />
      </span>
    </span>
  )
}

/** A month grid for the date pickers. Days before `today` are off, as the app disables them. Dec 2026: firstWeekday 2, days 31. */
export function Calendar({ month, firstWeekday, days, today, selected, hovered, onPick }: { month: string; firstWeekday: number; days: number; today?: number; selected?: number | null; hovered?: number | null; onPick?: (day: number) => void }) {
  return (
    <div className="w-[252px] border border-[#373737] bg-[#0E0E0E] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
      <div className="mb-2 flex items-center justify-between text-xs font-medium">
        <Icon name="chevronLeft" size={14} className="opacity-50" />
        {month}
        <Icon name="chevronRight" size={14} className="opacity-50" />
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] text-[#F5F3F0]/40">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <span key={d} className="py-1">{d}</span>
        ))}
        {Array.from({ length: firstWeekday }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1
          const past = today !== undefined && d < today
          const on = d === selected
          return (
            <span key={d} onClick={onPick && !past ? () => onPick(d) : undefined} className={`relative flex h-8 items-center justify-center text-[11px] transition-colors duration-150 ${past ? 'text-[#F5F3F0]/20' : on ? 'font-medium text-[#181818]' : hovered === d ? 'bg-white/[0.06] text-[#F5F3F0]' : 'text-[#F5F3F0]/80'} ${d === today && !on ? 'border border-[#373737]' : ''}`}>
              {on ? <motion.span className="absolute inset-0.5 bg-[#F5F3F0]" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }} /> : null}
              <span className="relative">{d}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** Headline text in the stand-in serif with the white→grey gradient fill (payment page, welcome). */
export function Heading({ children, size = 40, className = '' }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <span className={`inline-block w-fit bg-clip-text pb-1 text-transparent ${className}`} style={{ fontFamily: serif.style.fontFamily, fontSize: size, lineHeight: 1.05, letterSpacing: '-0.01em', backgroundImage: GRADIENT }}>
      {children}
    </span>
  )
}

/** A 1px moving metal edge, standing in for metal-fx (Ask Teloa's outline). Put it inside a `relative` box. */
export function MetalEdge() {
  const reduce = useReducedMotion()
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute -inset-px"
      style={{
        padding: 1,
        backgroundImage: 'linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.95) 44%, #8C8C8C 52%, #D9D9D9 58%, transparent 72%)',
        backgroundSize: '260% 100%',
        WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
      initial={{ backgroundPosition: '120% 0' }}
      animate={reduce ? undefined : { backgroundPosition: ['120% 0', '-160% 0'] }}
      transition={{ duration: 3.4, repeat: Infinity, ease: 'linear', repeatDelay: 1.2 }}
    />
  )
}

/** The Ask Teloa sparkle, filled with a slowly turning chrome gradient (metal-fx's stand-in). */
export function Sparkle({ size = 22, still = false }: { size?: number; still?: boolean }) {
  const reduce = useReducedMotion()
  const id = `sp${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="block">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#8C8C8C" />
          <stop offset="0.55" stopColor="#F6F6F4" />
          <stop offset="0.78" stopColor="#A4A3A1" />
          <stop offset="1" stopColor="#FFFFFF" />
          {reduce || still ? null : <animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="5s" repeatCount="indefinite" />}
        </linearGradient>
      </defs>
      <path d="M8 0C8.6 4.4 11.6 7.4 16 8C11.6 8.6 8.6 11.6 8 16C7.4 11.6 4.4 8.6 0 8C4.4 7.4 7.4 4.4 8 0Z" fill={`url(#${id})`} />
    </svg>
  )
}

/** The success window's drawing (kind "done"); its check draws itself. */
export function DoneArt() {
  const reduce = useReducedMotion()
  const id = `da${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const grid = Array.from({ length: 18 }, (_, i) => `M${10.5 + i * 12} 0V140`).join('') + Array.from({ length: 11 }, (_, i) => `M0 ${10.5 + i * 12}H220`).join('')
  return (
    <svg viewBox="0 0 220 140" className="h-[112px] w-[176px]" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-fade`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(110 70) scale(110 70)">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="140">
          <rect width="220" height="140" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}-mask)`}>
        <path d={grid} stroke="#F5F3F0" strokeOpacity="0.08" />
      </g>
      <rect x="74.5" y="22.5" width="72" height="90" fill="#141414" stroke="#F5F3F0" strokeOpacity="0.35" />
      <path d="M74.5 36.5H146.5" stroke="#F5F3F0" strokeOpacity="0.2" />
      <path d="M84 46.5H136M84 54.5H124" stroke="#F5F3F0" strokeOpacity="0.25" strokeDasharray="3 3" />
      <motion.path d="M93 82.5L104 93.5L129 66.5" stroke="#F5F3F0" strokeOpacity="0.85" strokeWidth="2" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.25, ease: EASE_OUT }} />
      <path d="M74.5 122.5H146.5M74.5 119V126M146.5 119V126" stroke="#F5F3F0" strokeOpacity="0.2" />
    </svg>
  )
}

/** The app's toast: white box, dark text, top centre of the window. Put it in AppShell's `overlay`. */
export function Toast({ message, show = true }: { message: string | null; show?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <div className="pointer-events-none absolute inset-x-0 top-6 z-[60] flex justify-center">
      <AnimatePresence>
        {show && message ? (
          <motion.div key={message} initial={reduce ? false : { opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3, ease: EASE_OUT }} className="flex items-center gap-3 bg-white px-4 py-3 text-xs text-[#0A0D12]">
            <span className="font-medium">{message}</span>
            <span className="ms-2 text-sm leading-none font-bold text-[#0A0D12]/60">✕</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/**
 * A centred window over the whole app, with the app's dim and blur, fading and
 * growing in from 95% over 200 ms. `staff`: the admin/worker window (#141414
 * header with title, subtitle and a square ✕; footer strip). `request`: the
 * client's Create a new request window (56px header, `hint` on the right, a
 * "Close" button; body unpadded). Put it in AppShell's `overlay`.
 */
export function Modal({ open, title, subtitle, hint, footer, children, width = 560, height, variant = 'staff', bodyClassName = '' }: { open: boolean; title: string; subtitle?: ReactNode; hint?: string; footer?: ReactNode; children?: ReactNode; width?: number; height?: number; variant?: 'staff' | 'request'; bodyClassName?: string }) {
  const reduce = useReducedMotion()
  const request = variant === 'request'
  return (
    <AnimatePresence>
      {open ? (
        <motion.div key="modal" className="absolute inset-0 z-50 flex items-center justify-center" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[4px]" />
          <motion.div role="dialog" aria-label={title} initial={reduce ? false : { scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} transition={{ duration: 0.2, ease: EASE_OUT }} className={`relative flex max-h-[720px] flex-col overflow-hidden border bg-[#0E0E0E] shadow-[0_24px_64px_rgba(0,0,0,0.6)] ${request ? 'border-[#2A2A2A]' : 'border-[#373737]'}`} style={{ width, height }}>
            {request ? (
              <header className="flex h-[56px] shrink-0 items-center justify-between gap-4 border-b border-[#2A2A2A] bg-[#141414] ps-6 pe-3">
                <p className="text-[14px]/[18px] font-medium">{title}</p>
                <div className="flex items-center gap-4">
                  {hint ? <span className="text-[11px]/[14px] text-[#F5F3F0]/45">{hint}</span> : null}
                  <span className="inline-flex h-9 items-center border border-[#2A2A2A] px-4 text-xs font-medium">Close</span>
                </div>
              </header>
            ) : (
              <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#373737] bg-[#141414] px-5 py-4">
                <div className="grid min-w-0 gap-1">
                  <p className="text-base/6 font-medium">{title}</p>
                  {subtitle ? <p className="truncate text-[11px] text-[#F5F3F0]/50">{subtitle}</p> : null}
                </div>
                <span className="inline-flex size-7 shrink-0 items-center justify-center border border-[#373737] text-[#F5F3F0]/70"><Icon name="x" size={13} /></span>
              </header>
            )}
            <div className={`min-h-0 flex-1 overflow-hidden ${request ? '' : 'grid content-start gap-5 px-5 py-5'} ${bodyClassName}`}>{children}</div>
            {footer ? <footer className={`flex shrink-0 items-center justify-between gap-3 border-t bg-[#141414] ${request ? 'border-[#2A2A2A] px-6 py-3 pe-4' : 'border-[#373737] px-5 py-3.5'}`}>{footer}</footer> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/**
 * A panel that slides in from the right under the top bar (x 440→0, 0.35 s,
 * ease [0.32, 0.72, 0, 1]): the Teloa Intelligence panel. With `icons` it
 * draws that panel's History / New conversation / Close buttons.
 */
export function SidePanel({ open, title = 'Teloa Intelligence', width = 440, top = 57.6, icons = true, footer, children }: { open: boolean; title?: ReactNode; width?: number; top?: number; icons?: boolean; footer?: ReactNode; children?: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {open ? (
        <motion.aside key="side-panel" initial={reduce ? false : { x: width }} animate={{ x: 0 }} exit={{ x: width }} transition={{ duration: 0.35, ease: EASE_PANEL }} className="absolute end-0 bottom-0 z-30 flex flex-col border-s border-[#262626] bg-[#0E0E0E]" style={{ top, width }}>
          <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#262626] px-5">
            <div className="text-base font-medium">{title}</div>
            {icons ? (
              <div className="flex items-center gap-2">
                {(['clock', 'plus', 'panelRightClose'] as const).map((n) => (
                  <span key={n} className="inline-flex size-8 items-center justify-center border border-[#262626]"><Icon name={n} /></span>
                ))}
              </div>
            ) : null}
          </header>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-5 py-6">{children}</div>
          {footer ? <div className="shrink-0 border-t border-[#262626] p-5">{footer}</div> : null}
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}

// ---------- the shell ----------

export type ShellPage = 'dashboard' | 'plan-requests' | 'custom-requests' | 'settings' | 'workers' | 'clients' | 'reports' | 'posts' | 'waitlist' | 'tasks'
type NavLink = { key: ShellPage; label: string; icon: IconName } | { group: string; icon: IconName; items: { key: ShellPage; label: string }[] }

const REQUESTS_GROUP = (icon: IconName): NavLink => ({ group: 'Requests', icon, items: [{ key: 'plan-requests', label: 'Plan Requests' }, { key: 'custom-requests', label: 'Custom Requests' }] })

/** Each app's sidebar, from user-layout / admin-layout / worker-layout. */
const NAV: Record<Surface, NavLink[]> = {
  client: [{ key: 'dashboard', label: 'Dashboard', icon: 'dashboard' }, REQUESTS_GROUP('request'), { key: 'settings', label: 'Settings', icon: 'settings' }],
  admin: [
    { key: 'dashboard', label: 'Dashboard', icon: 'grid' },
    REQUESTS_GROUP('brief'),
    { key: 'workers', label: 'Workers', icon: 'users' },
    { key: 'clients', label: 'Users & companies', icon: 'building' },
    { key: 'reports', label: 'Reports', icon: 'chart' },
    { key: 'posts', label: 'Blog posts', icon: 'doc' },
    { key: 'waitlist', label: 'Waitlist', icon: 'waitlist' },
    { key: 'settings', label: 'Settings', icon: 'sliders' },
  ],
  worker: [
    { key: 'dashboard', label: 'Dashboard', icon: 'grid' },
    { key: 'tasks', label: 'My tasks', icon: 'tasks' },
    { key: 'settings', label: 'Settings', icon: 'sliders' },
  ],
}

/** The top bar search's placeholder, per app and page (top-bar-search and each page's search config). */
function searchPlaceholder(surface: Surface, page: ShellPage) {
  if (surface === 'client' && page === 'plan-requests') return 'Search plan requests…'
  if (surface === 'client' && page === 'custom-requests') return 'Search custom requests…'
  if (surface === 'admin' && page === 'workers') return 'Search workers…'
  if (surface === 'admin' && page === 'clients') return 'Search clients…'
  if (surface === 'worker' && page === 'tasks') return 'Search by client, brief or type'
  return 'Search requests…'
}

const CRUMBS: Record<ShellPage, string> = { dashboard: 'Dashboard', 'plan-requests': 'Plan requests', 'custom-requests': 'Custom requests', settings: 'Settings', workers: 'Workers', clients: 'Users & companies', reports: 'Reports', posts: 'Blog posts', waitlist: 'Waitlist', tasks: 'My tasks' }
const BADGE: Record<Surface, string> = { client: 'Client app', admin: 'Admin app', worker: 'Worker app' }

/** The shell's pointable parts, for `hover` / `pressed`. */
export type ShellTarget = `nav-${ShellPage}` | 'search' | 'ask' | 'spark' | 'change-plan' | 'new-request' | 'account'

/**
 * The 1280×800 app window. Sidebar: logo, a chip naming the app, that app's
 * nav, the workspace (client) or account (admin, worker) at the foot. Top bar:
 * the breadcrumb (client "Kally Workspace / Page", staff "Teloa / Page", then
 * `trail`), search, and per app: client Ask Teloa ⌘J, Change plan, + New
 * request; admin `actions`; worker "Available · 1 of 2 slots" with slot bars.
 * The client also has the Ask Teloa rail on the right (sparkle, new, history),
 * and its page leaves room for it. `children`: the page under the top bar.
 * `panel`: over the page (SidePanel). `overlay`: over the whole window (Modal,
 * Toast). `hover`/`pressed` light a target; `onNav`/`onAction` make them
 * clickable (wire them to `api.go`).
 */
export function AppShell({ surface = 'client', page = 'dashboard', trail, children, panel, overlay, actions, hover, pressed, askOpen, workerSlots = { used: 1, total: 2 }, badge = true, width = 1280, height = 800, onNav, onAction }: { surface?: Surface; page?: ShellPage; trail?: string; children?: ReactNode; panel?: ReactNode; overlay?: ReactNode; actions?: ReactNode; hover?: ShellTarget | null; pressed?: ShellTarget | null; askOpen?: boolean; workerSlots?: { used: number; total: number }; badge?: boolean; width?: number; height?: number; onNav?: (page: ShellPage) => void; onAction?: (target: ShellTarget) => void }) {
  const reduce = useReducedMotion()
  const client = surface === 'client'
  const lit = (t: ShellTarget) => hover === t || pressed === t
  const act = (t: ShellTarget) => (onAction ? () => onAction(t) : undefined)
  const account = client ? WORKSPACE.user : surface === 'worker' ? { ...WORKER, email: WORKER.specialty } : { ...ADMIN, email: 'Operations' }
  const item = (key: ShellPage, label: string, icon?: IconName) => {
    const on = key === page
    const h = lit(`nav-${key}`)
    return (
      <li key={key} onClick={onNav ? () => onNav(key) : undefined} className={`flex h-9 items-center gap-2.5 border text-[13px] transition-colors duration-300 ${icon ? 'px-3' : 'ps-10 pe-3'} ${on ? 'border-[#373737] bg-white/[0.06] font-medium text-[#F5F3F0]' : `border-transparent ${h ? 'bg-[#F5F3F0]/[0.04] text-[#F5F3F0]' : icon ? 'text-[#F5F3F0]/70' : 'text-[#F5F3F0]/50'}`} ${onNav ? 'cursor-pointer' : ''}`}>
        {icon ? (
          <span className={on || h ? '' : 'opacity-70'}><Icon name={icon} size={18} /></span>
        ) : null}
        {label}
      </li>
    )
  }
  return (
    <TeloaRoot width={width} height={height} className="flex">
      <aside className="flex w-[230px] shrink-0 flex-col border-e border-[#373737] bg-[#0E0E0E]">
        <div className="flex h-16 items-center justify-between gap-2 border-b border-[#373737] px-5">
          <img src="/demos/teloa/teloa-logo-white.svg" alt="Teloa" className="h-6 w-auto" />
          {badge ? (
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={surface} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                <Chip>{BADGE[surface]}</Chip>
              </motion.span>
            </AnimatePresence>
          ) : null}
        </div>
        <ul className="flex min-h-0 flex-1 flex-col gap-1 px-3 py-4">
          {NAV[surface].map((link) =>
            'group' in link ? (
              <li key={link.group}>
                <div className={`flex h-9 items-center gap-2.5 px-3 text-[13px] ${link.items.some((s) => s.key === page) ? 'text-[#F5F3F0]' : 'text-[#F5F3F0]/70'}`}>
                  <span className="opacity-70"><Icon name={link.icon} size={18} /></span>
                  {link.group}
                  <Icon name="chevronDown" className="ms-auto opacity-50" />
                </div>
                <ul className="mt-1 flex flex-col gap-1">{link.items.map((s) => item(s.key, s.label))}</ul>
              </li>
            ) : (
              item(link.key, link.label, link.icon)
            ),
          )}
        </ul>
        <div className="border-t border-[#373737] p-3">
          <div className="flex items-center gap-3 bg-[#181818] px-3 py-2.5">
            <Avatar initials={client ? WORKSPACE.initials : account.initials} size={32} />
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="truncate text-[13px] font-medium">{client ? WORKSPACE.name : account.name}</span>
              <span className="truncate text-xs text-[#F5F3F0]/45">{account.email}</span>
            </span>
            <Icon name="chevronsUpDown" className="opacity-50" />
          </div>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0E0E0E]">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-[#373737] bg-[#141414] px-6">
          <span className="-ms-1 inline-flex size-8 items-center justify-center opacity-60"><Icon name="panelLeft" /></span>
          <nav className="flex min-w-0 items-center gap-2.5 text-sm">
            <span className="shrink-0 text-[#F5F3F0]/50">{client ? WORKSPACE.name : 'Teloa'}</span>
            <span className="text-[#F5F3F0]/30">/</span>
            <span className={trail ? 'shrink-0 text-[#F5F3F0]/50' : 'truncate font-medium'}>{CRUMBS[page]}</span>
            {trail ? (
              <>
                <span className="text-[#F5F3F0]/30">/</span>
                <span className="truncate font-medium">{trail}</span>
              </>
            ) : null}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <span onClick={act('search')} className={`flex h-8 w-[200px] items-center border bg-[#0E0E0E] ps-3 pe-1.5 transition-colors ${lit('search') ? 'border-white/30' : 'border-[#373737]'}`}>
              <span className="flex-1 truncate text-xs text-[#F5F3F0]/40">{searchPlaceholder(surface, page)}</span>
              <Kbd>/</Kbd>
            </span>
            {client ? (
              <>
                <span onClick={act('ask')} className={`relative inline-flex h-8 items-center gap-2 border ps-3 pe-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${askOpen || lit('ask') ? 'bg-white/[0.12]' : 'bg-[#0E0E0E]'} ${onAction ? 'cursor-pointer' : ''}`} style={{ borderImage: `${SILVER_LINE} 1` }}>
                  Ask Teloa
                  <Kbd>⌘J</Kbd>
                  <MetalEdge />
                </span>
                <Button state={lit('change-plan') ? 'hover' : 'idle'} onClick={act('change-plan')}>Change plan</Button>
                <Button variant="primary" state={pressed === 'new-request' ? 'pressed' : hover === 'new-request' ? 'hover' : 'idle'} onClick={act('new-request')}>+ New request</Button>
              </>
            ) : surface === 'worker' ? (
              <div className="flex h-8 items-center gap-2.5 border border-[#373737] px-2.5 text-[11px] whitespace-nowrap">
                <span className="text-[#4ADE80]/80">Available</span>
                <span className="text-[#F5F3F0]/50">
                  {workerSlots.used} of {workerSlots.total} slots
                </span>
                <SlotMeter used={workerSlots.used} limit={workerSlots.total} size="xs" />
              </div>
            ) : null}
            {actions}
            <Avatar initials={account.initials} size={29} tone="light" />
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col" style={client ? { marginRight: 50.4 } : undefined}>{children}</div>

        {client ? (
          <nav className="absolute end-0 top-16 bottom-0 flex w-14 flex-col items-center gap-2 border-s border-[#262626] bg-[#0E0E0E] pt-4">
            <span onClick={act('spark')} className={`inline-flex size-8 items-center justify-center transition-colors duration-150 ${lit('spark') || askOpen ? 'bg-white/[0.08]' : ''} ${onAction ? 'cursor-pointer' : ''}`}>
              <Sparkle />
            </span>
            {(['plus', 'clock'] as const).map((n) => (
              <span key={n} className="inline-flex size-8 items-center justify-center border border-[#262626]"><Icon name={n} /></span>
            ))}
          </nav>
        ) : null}
        {panel}
      </main>
      {overlay}
    </TeloaRoot>
  )
}
