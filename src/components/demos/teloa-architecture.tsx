'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { CSSProperties, ReactNode } from 'react'

import { geist, geistMono, serif } from './fonts'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'
import { useTyped, WORKSPACE } from './teloa-ui'

/*
 * How Teloa is built and shipped. One map of the stack, then four passes over
 * it: a deploy (staging first, then live), a client message arriving live in
 * the admin app, a plan payment coming in from Stripe, and how the one server
 * holds live and staging side by side.
 */

/* ---------------- canvas, colours, type ---------------- */

const W = 1200
const H = 720
const pct = (x: number, y: number): Point => ({ x: Math.round((x / W) * 1000) / 10, y: Math.round((y / H) * 1000) / 10 })
/**
 * The whole map on desktop. `at` only steers the phone, which sees under half
 * the width: wide(x) keeps desktop whole and points the phone at canvas x %.
 */
const wide = (x: number) => ({ scale: 1, at: { x, y: 50 } })

const INK = 'var(--color-ink)'
const PROSE = 'var(--color-prose)'
const MUTED = 'var(--color-muted)'
const CARD = 'var(--color-card)'
const BORDER = 'color-mix(in srgb, var(--color-ink) 13%, transparent)'
const RESTLINE = 'color-mix(in srgb, var(--color-ink) 24%, transparent)'
const WASH = 'color-mix(in srgb, var(--color-ink) 3%, transparent)'
const TRACK = 'color-mix(in srgb, var(--color-ink) 9%, transparent)'
const G = 'var(--g-ink)'
const GL = 'var(--g-line)'
const GS = 'var(--g-soft)'
const GW = 'var(--g-wash)'
const SANS = geist.style.fontFamily
const MONO = geistMono.style.fontFamily
const SERIF = serif.style.fontFamily
const EASE = [0.22, 1, 0.36, 1] as const
const TRAVEL = [0.45, 0, 0.55, 1] as const
const REST = `inset 0 0 0 1px ${BORDER}`
const LIT = `inset 0 0 0 1px ${GL}, 0 0 0 3px ${GS}, 0 12px 30px -14px var(--g-glow)`

/* ---------------- the map (px on the 1200×720 canvas) ---------------- */

type Rect = { x: number; y: number; w: number; h: number }

const R = {
  gh: { x: 24, y: 104, w: 216, h: 206 },
  client: { x: 24, y: 344, w: 216, h: 104 },
  admin: { x: 24, y: 456, w: 216, h: 104 },
  worker: { x: 24, y: 568, w: 216, h: 60 },
  visitor: { x: 24, y: 636, w: 216, h: 60 },
  droplet: { x: 268, y: 104, w: 596, h: 464 },
  staging: { x: 284, y: 144, w: 564, h: 92 },
  live: { x: 284, y: 248, w: 564, h: 304 },
  website: { x: 298, y: 280, w: 152, h: 100 },
  reverb: { x: 298, y: 440, w: 152, h: 98 },
  laravel: { x: 478, y: 280, w: 170, h: 258 },
  queue: { x: 676, y: 280, w: 158, h: 110 },
  redis: { x: 676, y: 426, w: 158, h: 112 },
  postgres: { x: 268, y: 584, w: 290, h: 112 },
  spaces: { x: 574, y: 584, w: 290, h: 112 },
  stripe: { x: 892, y: 104, w: 284, h: 85 },
  mailgun: { x: 892, y: 197, w: 284, h: 60 },
  openrouter: { x: 892, y: 265, w: 284, h: 85 },
  posthog: { x: 892, y: 358, w: 284, h: 78 },
  calcom: { x: 892, y: 444, w: 284, h: 60 },
  log: { x: 892, y: 512, w: 284, h: 184 },
  email: { x: 892, y: 262, w: 284, h: 182 },
} satisfies Record<string, Rect>

type NodeId =
  | 'gh' | 'client' | 'admin' | 'worker' | 'visitor' | 'staging' | 'live' | 'website' | 'reverb' | 'laravel'
  | 'queue' | 'redis' | 'postgres' | 'spaces' | 'stripe' | 'mailgun' | 'openrouter' | 'posthog' | 'calcom'

/** Every connection, as an SVG path. Packets travel them start → end. */
const P = {
  ghStaging: 'M 240 203 H 284',
  ghLive: 'M 240 267 H 284',
  clientLaravel: 'M 240 392 H 452 C 466 392 464 375 478 375',
  adminLaravel: 'M 240 476 C 262 476 264 406 290 406 H 452 C 466 406 464 405 478 405',
  workerLaravel: 'M 240 592 C 266 592 264 420 292 420 H 452 C 466 420 464 435 478 435',
  visitorWebsite: 'M 240 665 H 246 Q 258 665 258 653 V 342 Q 258 330 270 330 H 298',
  websiteLaravel: 'M 450 330 H 478',
  laravelReverb: 'M 478 490 H 450',
  reverbAdmin: 'M 298 500 H 240',
  laravelPostgres: 'M 520 538 V 584',
  laravelSpaces: 'M 610 538 V 584',
  laravelRedis: 'M 648 482 H 676',
  redisQueue: 'M 755 426 V 390',
  queueMailgun: 'M 834 318 C 866 318 862 227 892 227',
  stripeLaravel: 'M 892 146 H 882 Q 872 146 872 156 V 232 Q 872 242 862 242 H 573 Q 563 242 563 252 V 280',
  laravelOpenrouter: 'M 648 408 H 858 C 880 408 870 307 892 307',
  stagingSpaces: 'M 848 196 H 850 Q 856 196 856 204 V 584',
} as const
type EdgeId = keyof typeof P

/** Drawn faintly all the time, so the map reads as one system. */
const REST_EDGES: EdgeId[] = [
  'ghStaging', 'ghLive', 'clientLaravel', 'adminLaravel', 'workerLaravel', 'visitorWebsite', 'websiteLaravel', 'laravelReverb',
  'reverbAdmin', 'laravelPostgres', 'laravelSpaces', 'laravelRedis', 'redisQueue', 'queueMailgun', 'stripeLaravel', 'laravelOpenrouter',
]

/* ---------------- the script ---------------- */

type Pass = 'parts' | 'deploy' | 'realtime' | 'payment' | 'hosting'
type State = { pass: Pass; beat: number }
type Pkt = { e: EdgeId; at: number; dur: number }
/** One step of a pass: which nodes light up and when (ms into the step), the packets, and the log lines. */
type Beat = { lit: Partial<Record<NodeId, number>>; pk: Pkt[]; log: (readonly [string, string])[] }

const PASSES: { id: Pass; label: string; title: string }[] = [
  { id: 'parts', label: 'Parts', title: 'Two codebases, one server' },
  { id: 'deploy', label: 'Deploy', title: 'Staging first, then live' },
  { id: 'realtime', label: 'Realtime', title: 'A message, live' },
  { id: 'payment', label: 'Payment', title: 'A plan payment comes in' },
  { id: 'hosting', label: 'Hosting', title: 'One server, live and staging' },
]

const BEATS: Record<Pass, Beat[]> = {
  parts: [
    {
      lit: { website: 900, laravel: 1100 },
      pk: [],
      log: [['site', 'teloa.xyz · Next.js 16'], ['apps', 'one Laravel 12 app, three hosts'], ['host', 'one DigitalOcean droplet']],
    },
    {
      lit: { client: 0, admin: 300, worker: 600, laravel: 700 },
      pk: [
        { e: 'clientLaravel', at: 150, dur: 550 },
        { e: 'adminLaravel', at: 450, dur: 550 },
        { e: 'workerLaravel', at: 750, dur: 550 },
      ],
      log: [['routes', 'users.php → app.teloa.xyz'], ['routes', 'admin.php → admin.teloa.xyz'], ['routes', 'worker.php → worker.teloa.xyz']],
    },
    {
      lit: { stripe: 0, mailgun: 900, openrouter: 1400, posthog: 1700, calcom: 2000 },
      pk: [
        { e: 'stripeLaravel', at: 100, dur: 800 },
        { e: 'queueMailgun', at: 400, dur: 500 },
        { e: 'laravelOpenrouter', at: 800, dur: 600 },
      ],
      log: [['stripe', 'plans, invoices, pause, resume'], ['mail', 'Mailgun'], ['ai', 'DeepSeek V4.1 Flash · OpenRouter'], ['posthog', 'site + client app only'], ['cal', 'Book a call → Cal.com']],
    },
  ],
  deploy: [
    {
      lit: { gh: 0, staging: 1000 },
      pk: [{ e: 'ghStaging', at: 500, dur: 500 }],
      log: [['$', 'git push origin staging'], ['ci', 'tests.yml · PostgreSQL 17'], ['ci', 'deploy-test.yml · ssh']],
    },
    {
      lit: { staging: 0, spaces: 1900 },
      pk: [{ e: 'stagingSpaces', at: 1000, dur: 900 }],
      log: [
        ['server', 'git pull · own deploy key'],
        ['build', 'composer install · npm run build'],
        ['cdn', 'assets → cdn.teloa.xyz/app/staging'],
        ['db', 'php artisan migrate --force'],
        ['server', 'restart queue and Reverb'],
      ],
    },
    {
      lit: { gh: 0, staging: 0 },
      pk: [],
      log: [['ci', 'tests passed on PostgreSQL 17'], ['✓', 'checked on stg-app.teloa.xyz']],
    },
    {
      lit: { gh: 0, live: 900, website: 1100, laravel: 1200, reverb: 1300, queue: 1400, spaces: 2100 },
      pk: [
        { e: 'ghLive', at: 400, dur: 500 },
        { e: 'laravelSpaces', at: 1600, dur: 500 },
      ],
      log: [['$', 'git push origin master'], ['ci', 'deploy.yml · ssh'], ['ci', 'tests: already passed on staging'], ['live', 'restart teloa-queue, teloa-reverb']],
    },
  ],
  realtime: [
    {
      lit: { client: 0, laravel: 2100, postgres: 2600 },
      pk: [
        { e: 'clientLaravel', at: 1600, dur: 500 },
        { e: 'laravelPostgres', at: 2250, dur: 350 },
      ],
      log: [['POST', 'message · Investor deck refresh'], ['policy', 'can send on this thread'], ['db', 'one transaction: message + files']],
    },
    {
      lit: { laravel: 0, reverb: 500, admin: 1000, mailgun: 1700 },
      pk: [
        { e: 'laravelReverb', at: 150, dur: 350 },
        { e: 'reverbAdmin', at: 600, dur: 400 },
      ],
      log: [['reverb', 'MessageSent → thread.{id}-client'], ['admin', 'notice: database + broadcast'], ['mail', 'unread digest at the next 3-hourly run']],
    },
  ],
  payment: [
    {
      lit: { stripe: 0, laravel: 1200, postgres: 1800 },
      pk: [
        { e: 'stripeLaravel', at: 300, dur: 900 },
        { e: 'laravelPostgres', at: 1450, dur: 350 },
      ],
      log: [['POST', '/stripe/webhook'], ['event', 'customer.subscription.created'], ['cashier', 'signature ok · subscription saved'], ['plan', `${WORKSPACE.name} → ${WORKSPACE.plan.name}`]],
    },
    {
      lit: { laravel: 0, redis: 500, queue: 1000, mailgun: 1700 },
      pk: [
        { e: 'laravelRedis', at: 150, dur: 350 },
        { e: 'redisQueue', at: 650, dur: 350 },
        { e: 'queueMailgun', at: 1150, dur: 550 },
      ],
      log: [['queue', 'WorkspaceActivityNotification'], ['worker', 'teloa-queue picks it up'], ['mail', 'Mailgun → the owner and Teloa admins']],
    },
  ],
  hosting: [
    {
      lit: { staging: 0, live: 200, reverb: 600, queue: 800, redis: 1000 },
      pk: [],
      log: [
        ['pm2', 'teloa-landing · teloa-staging'],
        ['queue', 'teloa-queue · teloa-staging-queue'],
        ['reverb', 'teloa-reverb · teloa-staging-reverb'],
        ['redis', 'DB 0, 1 live · DB 2, 3 staging'],
        ['cookie', 'staging: teloa-staging-session'],
        ['cron', 'schedule:run every minute'],
      ],
    },
    {
      lit: { postgres: 0 },
      pk: [],
      log: [['db', 'managed PostgreSQL, off the server'], ['backup', 'database: daily'], ['backup', 'server: daily (keys, certs, jobs)'], ['code', 'a bad release rolls back in git']],
    },
  ],
}

// where the cursor goes (canvas px)
const PUSH = pct(196, 155)
const MERGE = pct(196, 241)
const STG_APP = pct(577, 179)
// beside the message, never on it: the Send button, then the space after "now"
const COMPOSER = pct(207, 424)
const ADMIN_MSG = pct(200, 537)

const st = (pass: Pass, beat: number): State => ({ pass, beat })

const STEPS: DemoStep<State>[] = [
  {
    label: 'Teloa runs on two codebases: a Next.js 16 website and one Laravel 12 app, both on one DigitalOcean server.',
    state: st('parts', 0),
    cursor: null,
    zoom: wide(47),
    hold: 3000,
  },
  {
    label: 'app., admin. and worker. are one Laravel app with routes split by subdomain: one codebase, one database.',
    state: st('parts', 1),
    cursor: pct(563, 400),
    zoom: wide(33),
    hold: 2600,
  },
  {
    label: 'Stripe bills, Mailgun emails, OpenRouter serves Ask Teloa, PostHog counts visits and Cal.com books calls.',
    state: st('parts', 2),
    cursor: pct(1000, 345),
    zoom: { scale: 1.35, at: { x: 63, y: 40 } }, phone: { x: 77, y: 50 },
    hold: 2600,
  },
  {
    label: 'A push to staging starts two jobs at once: the tests on PostgreSQL 17, and a deploy over SSH to staging.',
    state: st('deploy', 0),
    cursor: PUSH,
    click: true,
    zoom: { scale: 1.9, at: pct(150, 210) },
    hold: 2800,
  },
  {
    label: 'The server pulls with its own deploy key, builds, sends assets to the CDN, migrates and restarts its workers.',
    state: st('deploy', 1),
    zoom: wide(48.2),
    hold: 2600,
  },
  {
    label: 'Daniel checks the change on stg-app.teloa.xyz and waits for green tests. Only then does it go to master.',
    state: st('deploy', 2),
    cursor: STG_APP,
    click: true,
    zoom: { scale: 1.4, at: { x: 37, y: 34 } }, phone: { x: 41.5, y: 27.8 },
    hold: 2000,
  },
  {
    label: 'Master deploys live without rerunning tests: it only gets code that passed on staging, which saves CI minutes.',
    state: st('deploy', 3),
    cursor: MERGE,
    click: true,
    zoom: wide(23.5),
    hold: 3000,
  },
  {
    label: 'A client sends a message on Investor deck refresh. Laravel checks access and saves it in one transaction.',
    state: st('realtime', 0),
    cursor: COMPOSER,
    click: true,
    zoom: { scale: 1.6, at: { x: 21, y: 63.2 } },
    hold: 3000,
  },
  {
    label: 'Reverb puts it in the admin’s open thread at once. If it stays unread, the next 3-hourly digest emails it.',
    state: st('realtime', 1),
    cursor: ADMIN_MSG,
    zoom: { scale: 1.6, at: { x: 21, y: 63.2 } },
    hold: 2800,
  },
  {
    label: 'Stripe calls the app’s webhook when a plan starts. Cashier checks the signature and saves the subscription.',
    state: st('payment', 0),
    cursor: pct(990, 181),
    zoom: { scale: 1.35, at: { x: 63, y: 40 } }, phone: { x: 76, y: 50 },
    hold: 2600,
  },
  {
    label: 'The welcome email waits in a Redis queue; a worker that Supervisor keeps running sends it through Mailgun.',
    state: st('payment', 1),
    cursor: pct(980, 424),
    zoom: { scale: 1.35, at: { x: 63, y: 46 } }, phone: { x: 77.3, y: 45.8 },
    hold: 3000,
  },
  {
    label: 'A droplet, not App Platform: direct control of queues, the scheduler and Reverb. Live and staging share it.',
    state: st('hosting', 0),
    cursor: null,
    zoom: wide(47),
    hold: 3000,
  },
  {
    label: 'The database lives off the server with daily backups; a server backup covers its keys, certificates and jobs.',
    state: st('hosting', 1),
    cursor: null,
    zoom: { scale: 1.7, at: pct(420, 640) },
    hold: 3200,
  },
]

const stepOf = (pass: Pass, beat = 0) => Math.max(0, STEPS.findIndex((s) => s.state.pass === pass && s.state.beat === beat))

/* ---------------- styles ---------------- */

const CSS = `
.tarch { --g-ink: #4ADE80; --g-line: #4ADE80; --g-soft: color-mix(in srgb, #4ADE80 15%, transparent); --g-wash: color-mix(in srgb, #4ADE80 7%, transparent); --g-glow: rgb(74 222 128 / 0.5); }
:root[data-theme="light"] .tarch { --g-ink: #15803D; --g-line: #16A34A; --g-soft: color-mix(in srgb, #16A34A 15%, transparent); --g-wash: color-mix(in srgb, #16A34A 7%, transparent); --g-glow: rgb(22 163 74 / 0.4); }
.tarch-title { background: linear-gradient(120.79deg, #ffffff 23.78%, #a4a3a1 62.06%); -webkit-background-clip: text; background-clip: text; color: transparent; }
:root[data-theme="light"] .tarch-title { background: none; color: var(--color-ink); }
:root[data-theme="light"] .tarch-logo { filter: invert(1); }
@keyframes tarch-travel { 0% { offset-distance: 0%; opacity: 0; } 8% { opacity: 1; } 92% { opacity: 1; } 100% { offset-distance: 100%; opacity: 0; } }
.tarch-packet { position: absolute; left: 0; top: 0; width: 30px; height: 4px; offset-rotate: auto; offset-anchor: 100% 50%; animation-name: tarch-travel; animation-timing-function: cubic-bezier(.45,0,.55,1); animation-fill-mode: both; background: linear-gradient(90deg, transparent, var(--g-line)); pointer-events: none; }
.tarch-packet::after { content: ""; position: absolute; right: -3px; top: -3px; width: 10px; height: 10px; background: var(--g-line); box-shadow: 0 0 14px 3px var(--g-glow); }
@keyframes tarch-flash { 0% { opacity: 0; } 18% { opacity: 1; } 100% { opacity: 0; } }
.tarch-flash { position: absolute; inset: 0; background: var(--g-wash); box-shadow: 0 0 0 1px var(--g-line), 0 0 26px 2px var(--g-glow); animation: tarch-flash 1s ease-out both; pointer-events: none; }
@keyframes tarch-stripes { to { background-position: 10px 0; } }
.tarch-run { background-image: repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.35) 0 3px, transparent 3px 6px); background-size: 10px 10px; animation: tarch-stripes 0.6s linear infinite; }
@keyframes tarch-sweep { 0% { transform: translateX(-160px); opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { transform: translateX(580px); opacity: 0; } }
.tarch-sweep { position: absolute; top: 0; bottom: 0; left: 0; width: 160px; background: linear-gradient(90deg, transparent, var(--g-soft), transparent); animation: tarch-sweep 1.3s cubic-bezier(.45,0,.55,1) both; pointer-events: none; }
@keyframes tarch-blink { 50% { opacity: 0; } }
.tarch-caret { animation: tarch-blink 1s step-end infinite; }
@keyframes tarch-ping { 0% { box-shadow: 0 0 0 0 var(--g-glow); } 80%, 100% { box-shadow: 0 0 0 6px transparent; } }
.tarch-alive { animation: tarch-ping 1.3s ease-out infinite; }
@keyframes tarch-press { 0% { background: transparent; } 25% { background: var(--g-soft); } 100% { background: transparent; } }
.tarch-press { animation: tarch-press 0.6s ease-out both; }
.tarch button { font: inherit; color: inherit; cursor: pointer; }
.tarch button:focus-visible { outline: 2px solid var(--g-line); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .tarch-packet, .tarch-sweep, .tarch-flash { display: none; }
  .tarch-run, .tarch-caret, .tarch-alive, .tarch-press { animation: none; }
}
`

function Styles() {
  return (
    <style href="teloa-architecture" precedence="medium">
      {CSS}
    </style>
  )
}

/* ---------------- small pieces ---------------- */

type Ctx = { state: State; api: DemoApi; b: Beat; prev: Beat | null; k: string; reduce: boolean; intro: boolean }

const at = (c: Ctx, id: NodeId) => c.b.lit[id]
const on = (c: Ctx, pass: Pass, beat?: number) => c.state.pass === pass && (beat === undefined || c.state.beat === beat)
const past = (c: Ctx, pass: Pass, beat: number) => c.state.pass === pass && c.state.beat >= beat

/** Motion props: fade a piece in `ms` into the step (at once with Reduce Motion). Key it by the step. */
const appear = (c: Ctx, ms: number, y = 6) =>
  c.reduce
    ? { initial: false as const }
    : { initial: { opacity: 0, y }, animate: { opacity: 1, y: 0 }, transition: { delay: ms / 1000, duration: 0.4, ease: EASE } }

function Check({ size = 11, color = G }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M2.2 6.4l2.4 2.4 5.2-5.4" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="square" />
    </svg>
  )
}

function Bell() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 11V7.2a4 4 0 0 1 8 0V11l1.2 1.4H2.8L4 11z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M6.6 14.2h2.8" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}

function Chip({ children, lit, delay = 0, style }: { children: ReactNode; lit?: boolean; delay?: number; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        height: 22,
        padding: '0 7px',
        fontFamily: MONO,
        fontSize: 11,
        whiteSpace: 'nowrap',
        color: lit ? G : MUTED,
        background: lit ? GW : WASH,
        boxShadow: `inset 0 0 0 1px ${lit ? GL : BORDER}`,
        transition: `color .35s ease ${lit ? delay : 0}ms, background .35s ease ${lit ? delay : 0}ms, box-shadow .35s ease ${lit ? delay : 0}ms`,
        ...style,
      }}
    >
      {children}
    </span>
  )
}

function Title({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ fontSize: 14, fontWeight: 600, lineHeight: '18px', color: INK, whiteSpace: 'nowrap' }}>{children}</span>
      {right ? <span style={{ fontFamily: MONO, fontSize: 11, color: MUTED, whiteSpace: 'nowrap' }}>{right}</span> : null}
    </div>
  )
}

function Sub({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ marginTop: 3, fontSize: 12, lineHeight: '16px', color: MUTED, ...style }}>{children}</div>
}

function Foot({ children, lit, delay = 0 }: { children: ReactNode; lit?: boolean; delay?: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: 9,
        fontFamily: MONO,
        fontSize: 11,
        color: lit ? G : MUTED,
        opacity: lit ? 1 : 0.8,
        whiteSpace: 'nowrap',
        transition: `color .35s ease ${delay}ms`,
      }}
    >
      {children}
    </div>
  )
}

/** A node on the map. Lights up (and flashes) at its time in the step; rises in with the others on the first step. */
function Box({ c, id, r, i, children, pad = 12 }: { c: Ctx; id: NodeId; r: Rect; i: number; children: ReactNode; pad?: number }) {
  const t = at(c, id)
  const lit = t !== undefined
  const flash = lit && !c.reduce && (t > 0 || c.prev?.lit[id] === undefined)
  const intro = c.intro && !c.reduce
  return (
    <motion.div
      initial={intro ? { opacity: 0, y: 10 } : false}
      animate={intro ? { opacity: [0, 1], y: [10, 0] } : { opacity: 1, y: 0 }}
      transition={intro ? { delay: 0.1 + i * 0.05, duration: 0.5, ease: EASE } : { duration: 0.25 }}
      style={{
        position: 'absolute',
        left: r.x,
        top: r.y,
        width: r.w,
        height: r.h,
        padding: pad,
        boxSizing: 'border-box',
        background: CARD,
        boxShadow: lit ? LIT : REST,
        transition: `box-shadow 450ms ease ${lit && !c.reduce ? t : 0}ms`,
      }}
    >
      {children}
      {flash ? <span key={c.k} className="tarch-flash" style={{ animationDelay: `${t}ms` }} aria-hidden="true" /> : null}
    </motion.div>
  )
}

/* ---------------- header ---------------- */

function Header({ c }: { c: Ctx }) {
  const pass = PASSES.find((p) => p.id === c.state.pass) ?? PASSES[0]
  return (
    <>
      <div style={{ position: 'absolute', left: 32, top: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, color: MUTED }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demos/teloa/teloa-logo-white.svg" alt="Teloa" width={51} height={13} className="tarch-logo" style={{ display: 'block' }} />
          <span>how it’s built and shipped</span>
        </div>
        <div style={{ position: 'relative', height: 44, marginTop: 6 }}>
          <AnimatePresence initial={false}>
            <motion.div
              key={pass.id}
              className="tarch-title"
              initial={c.reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={c.reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -8, transition: { duration: 0.25 } }}
              transition={{ duration: 0.45, ease: EASE, delay: c.reduce ? 0 : 0.1 }}
              style={{ position: 'absolute', left: 0, top: 0, fontFamily: SERIF, fontSize: 38, lineHeight: '44px', whiteSpace: 'nowrap' }}
            >
              {pass.title}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 24, top: 32, display: 'flex' }} aria-label="Passes">
        {PASSES.map((p, i) => {
          const active = p.id === c.state.pass
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => c.api.go(stepOf(p.id))}
              aria-pressed={active}
              style={{
                position: 'relative',
                zIndex: active ? 1 : 0,
                height: 32,
                marginLeft: i ? -1 : 0,
                padding: '0 14px',
                fontFamily: MONO,
                fontSize: 12,
                color: active ? G : MUTED,
                background: active ? GW : CARD,
                border: `1px solid ${active ? GL : BORDER}`,
                transition: 'color .3s, background .3s, border-color .3s',
              }}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </>
  )
}

/* ---------------- GitHub Actions ---------------- */

/** A job's bar: fill to `to` over `dur` ms after `delay`; `done` is when its check shows; `fresh` starts it empty. */
type Job = { to: number; dur: number; delay: number; done?: number; skip?: boolean; fresh?: boolean }
const IDLE: Job = { to: 0, dur: 0, delay: 0 }
const DONE: Job = { to: 1, dur: 0, delay: 0, done: 0 }
const SKIP: Job = { to: 0, dur: 0, delay: 0, skip: true }

function jobsFor(s: State): [Job, Job, Job, Job] {
  if (s.pass === 'parts') return [IDLE, IDLE, IDLE, IDLE]
  if (s.pass !== 'deploy') return [DONE, DONE, DONE, SKIP]
  if (s.beat === 0) return [{ to: 0.72, dur: 2400, delay: 300, fresh: true }, { to: 0.4, dur: 2200, delay: 600, fresh: true }, IDLE, IDLE]
  if (s.beat === 1) return [{ to: 1, dur: 900, delay: 0, done: 900 }, { to: 1, dur: 1900, delay: 0, done: 1900 }, IDLE, IDLE]
  if (s.beat === 2) return [DONE, DONE, IDLE, IDLE]
  return [DONE, DONE, { to: 1, dur: 1900, delay: 400, done: 2300, fresh: true }, { ...SKIP, delay: 400 }]
}

function JobRow({ c, label, j }: { c: Ctx; label: string; j: Job }) {
  const running = j.to > 0 && j.done === undefined
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 19, fontSize: 12, color: PROSE }}>
      <span style={{ whiteSpace: 'nowrap' }}>{label}</span>
      {j.skip ? (
        <motion.span key={`${c.k}-skip`} {...appear(c, j.delay, 0)} style={{ fontFamily: MONO, fontSize: 11, color: MUTED }}>
          not run
        </motion.span>
      ) : (
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ position: 'relative', width: 44, height: 6, background: TRACK, overflow: 'hidden' }}>
            <motion.span
              key={j.fresh ? c.k : 'bar'}
              initial={j.fresh && !c.reduce ? { width: '0%' } : false}
              animate={{ width: `${j.to * 100}%` }}
              transition={c.reduce || j.dur === 0 ? { duration: 0 } : { duration: j.dur / 1000, delay: j.delay / 1000, ease: 'linear' }}
              className={running ? 'tarch-run' : undefined}
              style={{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: GL }}
            />
          </span>
          <span style={{ width: 11, height: 11, display: 'flex' }}>
            {j.done !== undefined ? (
              <motion.span
                key={`${c.k}-done`}
                initial={c.reduce || j.done === 0 ? false : { opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: j.done / 1000, type: 'spring', stiffness: 400, damping: 18 }}
                style={{ display: 'flex' }}
              >
                <Check />
              </motion.span>
            ) : null}
          </span>
        </span>
      )}
    </div>
  )
}

function Branch({ c, name, action, pressed, step }: { c: Ctx; name: string; action: string; pressed: boolean; step: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 22 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: MONO, fontSize: 11, color: INK }}>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 2v8M3 6.5c0-2 1.6-2.6 3.2-2.6H9" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <rect x="1.6" y="9" width="2.8" height="2.8" fill="currentColor" />
          <rect x="8.4" y="2.5" width="2.8" height="2.8" fill="currentColor" />
        </svg>
        {name}
      </span>
      <button
        type="button"
        onClick={() => c.api.go(step)}
        className={pressed && !c.reduce ? 'tarch-press' : undefined}
        key={pressed ? c.k : 'idle'}
        style={{ width: 64, height: 22, fontFamily: MONO, fontSize: 11, background: 'transparent', border: `1px solid ${pressed ? GL : BORDER}`, color: pressed ? G : PROSE }}
      >
        {action}
      </button>
    </div>
  )
}

function GitHub({ c }: { c: Ctx }) {
  const [st1, st2, ma1, ma2] = jobsFor(c.state)
  return (
    <Box c={c} id="gh" r={R.gh} i={0}>
      <Title right="site + app">GitHub Actions</Title>
      <div style={{ marginTop: 12 }}>
        <Branch c={c} name="staging" action="git push" pressed={on(c, 'deploy', 0)} step={stepOf('deploy', 0)} />
        <div style={{ marginTop: 6 }}>
          <JobRow c={c} label="tests · PostgreSQL 17" j={st1} />
          <div style={{ height: 2 }} />
          <JobRow c={c} label="deploy over SSH" j={st2} />
        </div>
      </div>
      <div style={{ margin: '6px 0', height: 4, backgroundImage: `repeating-linear-gradient(-45deg, ${BORDER} 0 1px, transparent 1px 5px)` }} />
      <Branch c={c} name="master" action="merge" pressed={on(c, 'deploy', 3)} step={stepOf('deploy', 3)} />
      <div style={{ marginTop: 6 }}>
        <JobRow c={c} label="deploy over SSH" j={ma1} />
        <div style={{ height: 2 }} />
        <JobRow c={c} label="tests" j={ma2} />
      </div>
    </Box>
  )
}

/* ---------------- browsers ---------------- */

const MESSAGE = 'Q4 numbers confirmed. Go ahead with v4.'

function Bubble({ children, mine }: { children: ReactNode; mine?: boolean }) {
  return (
    <div
      style={{
        padding: '6px 9px',
        fontSize: 12,
        lineHeight: '16px',
        color: INK,
        background: mine ? GW : WASH,
        boxShadow: `inset 0 0 0 1px ${mine ? GS : BORDER}`,
      }}
    >
      {children}
    </div>
  )
}

function Client({ c }: { c: Ctx }) {
  const typing = on(c, 'realtime', 0)
  const typed = useTyped(MESSAGE, { play: typing, ms: 28, jitter: 12, delay: 150 })
  const sentLater = on(c, 'realtime', 1)
  return (
    <Box c={c} id="client" r={R.client} i={5}>
      <Title right="app.teloa.xyz">Client</Title>
      {typing || sentLater ? (
        <>
          <div style={{ marginTop: 4, fontSize: 11, lineHeight: '15px', color: MUTED, whiteSpace: 'nowrap' }}>Investor deck refresh · Messages</div>
          <div style={{ position: 'relative', marginTop: 4, height: 38 }}>
            {typing ? (
              <motion.div
                key={`${c.k}-composer`}
                initial={c.reduce ? false : { opacity: 1 }}
                animate={c.reduce ? { opacity: 0 } : { opacity: [1, 1, 0] }}
                transition={c.reduce ? { duration: 0 } : { duration: 1.75, times: [0, 0.9, 1] }}
                style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'stretch', gap: 6 }}
              >
                <div style={{ flex: 1, padding: '5px 8px', fontSize: 12, lineHeight: '16px', color: INK, boxShadow: `inset 0 0 0 1px ${BORDER}`, background: WASH }}>
                  {typed}
                  <span className="tarch-caret" style={{ display: 'inline-block', width: 1, height: 13, marginLeft: 1, verticalAlign: -2, background: INK }} />
                </div>
                <button
                  type="button"
                  onClick={() => c.api.go(stepOf('realtime', 1))}
                  className={c.reduce ? undefined : 'tarch-press'}
                  style={{ width: 42, alignSelf: 'flex-end', height: 24, fontFamily: MONO, fontSize: 11, border: `1px solid ${GL}`, background: 'transparent', color: G, animationDelay: '1450ms' }}
                >
                  Send
                </button>
              </motion.div>
            ) : null}
            <motion.div
              key={`${c.k}-sent`}
              {...(typing ? appear(c, 1700) : { initial: false as const })}
              style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}
            >
              <Bubble mine>{MESSAGE}</Bubble>
            </motion.div>
          </div>
        </>
      ) : (
        <Sub>Requests, messages, files, approvals and payments</Sub>
      )}
    </Box>
  )
}

function Admin({ c }: { c: Ctx }) {
  const arrived = on(c, 'realtime', 1)
  return (
    <Box c={c} id="admin" r={R.admin} i={6}>
      <Title
        right={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {arrived ? (
              <motion.span key={`${c.k}-bell`} {...appear(c, 1050, 0)} style={{ position: 'relative', display: 'inline-flex', color: INK }}>
                <Bell />
                <span style={{ position: 'absolute', right: -2, top: -1, width: 5, height: 5, background: GL }} />
              </motion.span>
            ) : null}
            admin.teloa.xyz
          </span>
        }
      >
        Admin
      </Title>
      {arrived ? (
        <>
          <div style={{ marginTop: 4, fontSize: 11, lineHeight: '15px', color: MUTED, whiteSpace: 'nowrap' }}>Kally Workspace · Investor deck refresh</div>
          <motion.div key={`${c.k}-msg`} {...appear(c, 1000, 8)} style={{ marginTop: 4 }}>
            <Bubble>
              {MESSAGE}
              <span style={{ marginLeft: 6, fontFamily: MONO, fontSize: 10.5, color: G }}>now</span>
            </Bubble>
          </motion.div>
        </>
      ) : (
        <Sub>Timelines, workers, quotes and reviews</Sub>
      )}
    </Box>
  )
}

function Small({ c, id, r, i, name, host, sub }: { c: Ctx; id: NodeId; r: Rect; i: number; name: string; host: string; sub: string }) {
  return (
    <Box c={c} id={id} r={r} i={i} pad={10}>
      <Title right={host}>{name}</Title>
      <Sub>{sub}</Sub>
    </Box>
  )
}

/* ---------------- the droplet ---------------- */

function Lane({ c, id, r, label, children }: { c: Ctx; id: 'staging' | 'live'; r: Rect; label: string; children?: ReactNode }) {
  const t = at(c, id)
  const lit = t !== undefined
  const delay = lit && !c.reduce ? t : 0
  const sweep = !c.reduce && ((id === 'staging' && on(c, 'deploy', 1)) || (id === 'live' && on(c, 'deploy', 3)))
  const intro = c.intro && !c.reduce
  return (
    <motion.div
      initial={intro ? { opacity: 0 } : false}
      animate={intro ? { opacity: [0, 1] } : { opacity: 1 }}
      transition={intro ? { delay: id === 'staging' ? 0.15 : 0.2, duration: 0.6 } : { duration: 0.2 }}
      style={{
        position: 'absolute',
        left: r.x,
        top: r.y,
        width: r.w,
        height: r.h,
        overflow: 'hidden',
        background: lit ? GW : WASH,
        outline: `1px ${lit ? 'solid' : 'dashed'} ${lit ? GL : BORDER}`,
        outlineOffset: -1,
        transition: `background .45s ease ${delay}ms, outline-color .45s ease ${delay}ms`,
      }}
    >
      <div style={{ position: 'absolute', left: 14, top: 7, fontFamily: MONO, fontSize: 11, letterSpacing: '0.08em', color: lit ? G : MUTED, transition: `color .45s ease ${delay}ms` }}>{label}</div>
      {sweep ? <span key={c.k} className="tarch-sweep" style={{ animationDelay: id === 'staging' ? '200ms' : '900ms' }} aria-hidden="true" /> : null}
      {children}
    </motion.div>
  )
}

const STG_CHIPS = [
  { id: 'site', text: 'test.teloa.xyz · Next.js' },
  { id: 'app', text: 'stg-app.teloa.xyz · Laravel' },
  { id: 'queue', text: 'queue workers' },
  { id: 'reverb', text: 'Reverb' },
  { id: 'redis', text: 'Redis DB 2, 3' },
  { id: 'cookie', text: 'own sign-in cookie' },
] as const

function stagingLit(s: State, id: (typeof STG_CHIPS)[number]['id']): number | undefined {
  if (s.pass === 'deploy' && s.beat === 1) return ({ site: 700, app: 1000, queue: 2000, reverb: 2150 } as Record<string, number>)[id]
  if (s.pass === 'deploy' && s.beat === 2) return id === 'site' || id === 'app' ? 0 : undefined
  if (s.pass === 'hosting' && s.beat === 0) return STG_CHIPS.findIndex((x) => x.id === id) * 90
  return undefined
}

function Staging({ c }: { c: Ctx }) {
  const checked = past(c, 'deploy', 2)
  const chip = (x: (typeof STG_CHIPS)[number]) => {
    const t = stagingLit(c.state, x.id)
    const lit = t !== undefined
    const content = (
      <Chip lit={lit} delay={c.reduce ? 0 : (t ?? 0)}>
        {x.text}
        {x.id === 'app' && checked ? (
          <motion.span
            key={c.state.beat === 2 ? c.k : 'kept'}
            initial={c.reduce || c.state.beat !== 2 ? false : { opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18 }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 2, color: G }}
          >
            <Check size={10} />
            checked
          </motion.span>
        ) : null}
      </Chip>
    )
    if (x.id !== 'app') return <span key={x.id}>{content}</span>
    return (
      <button key={x.id} type="button" onClick={() => c.api.go(stepOf('deploy', 2))} aria-label="Check the change on staging" style={{ padding: 0, border: 0, background: 'transparent' }}>
        {content}
      </button>
    )
  }
  return (
    <Lane c={c} id="staging" r={R.staging} label="STAGING">
      <div style={{ position: 'absolute', left: 14, top: 26, display: 'flex', gap: 8 }}>{STG_CHIPS.slice(0, 2).map(chip)}</div>
      <div style={{ position: 'absolute', left: 14, top: 56, display: 'flex', gap: 8 }}>{STG_CHIPS.slice(2).map(chip)}</div>
    </Lane>
  )
}

function Droplet({ c }: { c: Ctx }) {
  const r = R.droplet
  const hosting = on(c, 'hosting', 0)
  const backup = on(c, 'hosting', 1)
  const intro = c.intro && !c.reduce
  return (
    <motion.div
      initial={intro ? { opacity: 0 } : false}
      animate={intro ? { opacity: [0, 1] } : { opacity: 1 }}
      transition={intro ? { duration: 0.6 } : { duration: 0.2 }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, boxShadow: `inset 0 0 0 1px ${BORDER}` }} />
      <div style={{ position: 'absolute', left: r.x + 16, top: r.y + 11, display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: INK }}>DigitalOcean Droplet</span>
        <span style={{ fontSize: 12, color: MUTED }}>one server, Ubuntu</span>
      </div>
      <div style={{ position: 'absolute', right: W - (r.x + r.w) + 16, top: r.y + 9, display: 'flex', gap: 6 }}>
        {['nginx', 'PHP-FPM', 'PM2', 'Supervisor'].map((t, i) => (
          <Chip key={t} lit={hosting && (t === 'PM2' || t === 'Supervisor')} delay={hosting && !c.reduce ? 300 + i * 120 : 0} style={{ height: 20 }}>
            {t}
          </Chip>
        ))}
      </div>
      <AnimatePresence>
        {backup ? (
          <motion.div
            key="backup"
            initial={c.reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ delay: c.reduce ? 0 : 1.5, duration: 0.4, ease: EASE }}
            style={{ position: 'absolute', left: r.x + 16, top: r.y + r.h - 10 }}
          >
            <Chip lit style={{ background: CARD }}>
              <Check size={10} />
              server backup · daily
            </Chip>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  )
}

function Website({ c }: { c: Ctx }) {
  const h = on(c, 'hosting', 0)
  return (
    <Box c={c} id="website" r={R.website} i={2}>
      <Title>teloa.xyz</Title>
      <Sub>Next.js 16. Plans come from the app’s API.</Sub>
      <Foot lit={h}>pm2 · teloa-landing</Foot>
    </Box>
  )
}

function Alive({ c, show }: { c: Ctx; show: boolean }) {
  if (!show) return null
  return (
    <motion.span
      key={c.k}
      {...appear(c, 700, 0)}
      className="tarch-alive"
      style={{ position: 'absolute', right: 12, top: 15, width: 7, height: 7, background: GL }}
      aria-hidden="true"
    />
  )
}

function Reverb({ c }: { c: Ctx }) {
  const h = on(c, 'hosting', 0)
  return (
    <Box c={c} id="reverb" r={R.reverb} i={4}>
      <Title>Reverb</Title>
      <Sub>Websockets for live messages and notices</Sub>
      <Foot lit={h}>teloa-reverb</Foot>
      <Alive c={c} show={h} />
    </Box>
  )
}

type Status = { id: string; text: string; at: number }

function laravelStatus(s: State): Status | null {
  if (s.pass === 'deploy' && s.beat === 3) return { id: 'dep', text: 'Deployed to live, migrated', at: 1250 }
  if (s.pass === 'realtime' && s.beat === 0) return { id: 'saved', text: 'Saved with its files in one transaction', at: 2100 }
  if (s.pass === 'realtime' && s.beat === 1) return { id: 'bc', text: 'Broadcast: MessageSent', at: 0 }
  if (s.pass === 'payment' && s.beat === 0) return { id: 'sub', text: 'Signature checked, subscription saved', at: 1250 }
  if (s.pass === 'payment' && s.beat === 1) return { id: 'q', text: 'Welcome email queued', at: 0 }
  return null
}

const HOSTS = [
  { host: 'app.teloa.xyz', parts: 700, realtime: 2100 },
  { host: 'admin.teloa.xyz', parts: 1000 },
  { host: 'worker.teloa.xyz', parts: 1300 },
] as const

function Laravel({ c }: { c: Ctx }) {
  const status = laravelStatus(c.state)
  return (
    <Box c={c} id="laravel" r={R.laravel} i={3}>
      <Title>Laravel 12</Title>
      <Sub>Inertia + React</Sub>
      <div style={{ marginTop: 12, fontFamily: MONO, fontSize: 11, letterSpacing: '0.06em', color: MUTED }}>ONE APP, THREE HOSTS</div>
      <div style={{ marginTop: 7, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {HOSTS.map((h) => {
          const t = on(c, 'parts', 1) ? h.parts : on(c, 'realtime', 0) && 'realtime' in h ? h.realtime : undefined
          return (
            <Chip key={h.host} lit={t !== undefined} delay={c.reduce ? 0 : (t ?? 0)} style={{ height: 24 }}>
              {h.host}
            </Chip>
          )
        })}
      </div>
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 10, height: 40 }}>
        <AnimatePresence initial={false}>
          {status ? (
            <motion.div
              key={`${c.k}-${status.id}`}
              initial={c.reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ delay: c.reduce ? 0 : status.at / 1000, duration: 0.35, ease: EASE }}
              style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', gap: 7, padding: '0 9px', fontSize: 11.5, lineHeight: '15px', color: INK, background: GW, boxShadow: `inset 0 0 0 1px ${GS}` }}
            >
              <Check />
              <span>{status.text}</span>
            </motion.div>
          ) : (
            <motion.div key="idle" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', fontSize: 11.5, lineHeight: '15px', color: MUTED }}>
              Routes split by subdomain, one database
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Box>
  )
}

function Queue({ c }: { c: Ctx }) {
  const h = on(c, 'hosting', 0)
  return (
    <Box c={c} id="queue" r={R.queue} i={7}>
      <Title>Queue workers</Title>
      <Sub>Emails and notices, plus the scheduler every minute</Sub>
      <Foot lit={h}>teloa-queue</Foot>
      <Alive c={c} show={h} />
    </Box>
  )
}

function Redis({ c }: { c: Ctx }) {
  const h = on(c, 'hosting', 0)
  return (
    <Box c={c} id="redis" r={R.redis} i={8}>
      <Title>Redis</Title>
      <Sub>Queues and cache</Sub>
      <div style={{ marginTop: 9, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5 }}>
        <Chip lit={h} delay={h && !c.reduce ? 1000 : 0}>DB 0, 1 · live</Chip>
        <Chip lit={h} delay={h && !c.reduce ? 1150 : 0}>DB 2, 3 · staging</Chip>
      </div>
    </Box>
  )
}

/* ---------------- off the server ---------------- */

const DAYS = [21, 22, 23, 24, 25, 26, 27]

function Postgres({ c }: { c: Ctx }) {
  const backups = on(c, 'hosting', 1)
  return (
    <Box c={c} id="postgres" r={R.postgres} i={9}>
      <Title right="DigitalOcean">PostgreSQL</Title>
      <Sub>Managed, off the server. Requests, messages, invoices.</Sub>
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: MONO, fontSize: 11, color: backups ? G : MUTED, transition: 'color .4s' }}>daily backups</span>
        <span style={{ display: 'flex', gap: 4 }}>
          {DAYS.map((d, i) => (
            <span key={d} style={{ position: 'relative', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 9.5, color: MUTED, boxShadow: `inset 0 0 0 1px ${BORDER}` }}>
              {d}
              {backups ? (
                <motion.span
                  key={c.k}
                  initial={c.reduce ? false : { opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: c.reduce ? 0 : 0.3 + i * 0.13, type: 'spring', stiffness: 420, damping: 20 }}
                  style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: G, background: 'color-mix(in srgb, var(--g-line) 16%, var(--color-card))', boxShadow: `inset 0 0 0 1px ${GL}` }}
                >
                  {d}
                </motion.span>
              ) : null}
            </span>
          ))}
        </span>
      </div>
    </Box>
  )
}

function Spaces({ c }: { c: Ctx }) {
  return (
    <Box c={c} id="spaces" r={R.spaces} i={10}>
      <Title right="cdn.teloa.xyz">Spaces + CDN</Title>
      <Sub>Files, media and build assets</Sub>
      <div style={{ position: 'absolute', left: 12, bottom: 10, display: 'flex', gap: 6 }}>
        <Chip lit={on(c, 'deploy', 3)} delay={c.reduce ? 0 : 2100}>/website</Chip>
        <Chip lit={on(c, 'deploy', 3)} delay={c.reduce ? 0 : 2150}>/app</Chip>
        <Chip lit={on(c, 'deploy', 1)} delay={c.reduce ? 0 : 1900}>…/staging</Chip>
      </div>
    </Box>
  )
}

/* ---------------- services ---------------- */

function Stripe({ c }: { c: Ctx }) {
  const event = c.state.pass === 'payment'
  return (
    <Box c={c} id="stripe" r={R.stripe} i={11}>
      <Title>Stripe</Title>
      <Sub>Subscriptions, invoices, pause and resume</Sub>
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 10 }}>
        {event ? (
          <motion.button
            key={c.state.beat === 0 ? c.k : 'kept'}
            type="button"
            onClick={() => c.api.go(stepOf('payment', 0))}
            {...(c.state.beat === 0 ? appear(c, 100, 4) : { initial: false as const })}
            style={{ padding: 0, border: 0, background: 'transparent' }}
          >
            <Chip lit={c.state.beat === 0}>customer.subscription.created</Chip>
          </motion.button>
        ) : (
          <span style={{ fontFamily: MONO, fontSize: 11, color: MUTED }}>webhook → app.teloa.xyz/stripe/webhook</span>
        )}
      </div>
    </Box>
  )
}

function Mailgun({ c }: { c: Ctx }) {
  const digest = on(c, 'realtime', 1)
  return (
    <Box c={c} id="mailgun" r={R.mailgun} i={12}>
      <Title>Mailgun</Title>
      <Sub>Sign-in codes, invites, updates, digests</Sub>
      {digest ? (
        <motion.div key={c.k} {...appear(c, 1700, 4)} style={{ position: 'absolute', right: 10, top: 10 }}>
          <Chip lit style={{ boxShadow: 'none', outline: `1px dashed ${GL}`, outlineOffset: -1 }}>
            unread digest · next run
          </Chip>
        </motion.div>
      ) : null}
    </Box>
  )
}

function OpenRouter({ c }: { c: Ctx }) {
  return (
    <Box c={c} id="openrouter" r={R.openrouter} i={13}>
      <Title right="Ask Teloa">OpenRouter</Title>
      <Sub>DeepSeek V4.1 Flash answers clients</Sub>
      <div style={{ position: 'absolute', left: 12, bottom: 10 }}>
        <Chip lit={on(c, 'parts', 2)} delay={c.reduce ? 0 : 1500}>
          only providers that keep no data
        </Chip>
      </div>
    </Box>
  )
}

function PostHog({ c }: { c: Ctx }) {
  const lit = on(c, 'parts', 2)
  return (
    <Box c={c} id="posthog" r={R.posthog} i={14}>
      <Title right={<span style={{ color: lit ? G : MUTED, transition: `color .35s ease ${lit && !c.reduce ? 1750 : 0}ms` }}>site + client app</span>}>PostHog</Title>
      <Sub>Counted in the browser. Admin, worker and staging send nothing.</Sub>
    </Box>
  )
}

function CalCom({ c }: { c: Ctx }) {
  const lit = on(c, 'parts', 2)
  return (
    <Box c={c} id="calcom" r={R.calcom} i={15}>
      <Title right={<span style={{ color: lit ? G : MUTED, transition: `color .35s ease ${lit && !c.reduce ? 2050 : 0}ms` }}>Book a call</span>}>Cal.com</Title>
      <Sub>Intro calls and project brief calls</Sub>
    </Box>
  )
}

function Email({ c }: { c: Ctx }) {
  const show = on(c, 'payment', 1)
  const r = R.email
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key="email"
          initial={c.reduce ? false : { opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          transition={{ delay: c.reduce ? 0 : 1.75, duration: 0.45, ease: EASE }}
          style={{
            position: 'absolute',
            left: r.x,
            top: r.y,
            width: r.w,
            height: r.h,
            padding: 12,
            boxSizing: 'border-box',
            background: CARD,
            boxShadow: `inset 0 0 0 1px ${GL}, 0 0 0 3px ${GS}, 0 24px 44px -18px rgb(0 0 0 / 0.55)`,
            transformOrigin: '50% 0',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 11, color: MUTED }}>
            <span>From Teloa</span>
            <span style={{ color: G }}>via Mailgun</span>
          </div>
          <div style={{ marginTop: 7, fontSize: 13, fontWeight: 600, lineHeight: '17px', color: INK }}>Welcome to Teloa — Your {WORKSPACE.plan.name} subscription is active</div>
          <div style={{ marginTop: 5, fontSize: 12, lineHeight: '16px', color: PROSE }}>
            Thank you for subscribing! Your <b style={{ fontWeight: 600, color: INK }}>{WORKSPACE.plan.name}</b> for <b style={{ fontWeight: 600, color: INK }}>{WORKSPACE.name}</b> is now active.
          </div>
          <div style={{ marginTop: 5, fontSize: 12, lineHeight: '16px', color: PROSE }}>You can start submitting requests right away from your dashboard.</div>
          <div style={{ marginTop: 9, display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', fontSize: 11.5, fontWeight: 600, color: 'var(--color-on-solid)', background: 'var(--color-solid)' }}>Go to Dashboard</div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/* ---------------- edges, packets, log ---------------- */

function trailOf(s: State): EdgeId[] {
  const before = BEATS[s.pass].slice(0, s.beat).flatMap((b) => b.pk.map((p) => p.e))
  const now = new Set(BEATS[s.pass][s.beat].pk.map((p) => p.e))
  return Array.from(new Set(before)).filter((e) => !now.has(e))
}

function Edges({ c }: { c: Ctx }) {
  const intro = c.intro && !c.reduce
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }} aria-hidden="true">
      {REST_EDGES.map((id, i) => (
        <motion.path
          key={id}
          d={P[id]}
          fill="none"
          stroke={RESTLINE}
          strokeWidth={1.2}
          strokeDasharray="2 4"
          initial={intro ? { opacity: 0 } : false}
          animate={intro ? { opacity: [0, 1] } : { opacity: 1 }}
          transition={intro ? { delay: 0.6 + i * 0.05, duration: 0.5 } : { duration: 0.2 }}
        />
      ))}
      {trailOf(c.state).map((id) => (
        <path key={`trail-${id}`} d={P[id]} fill="none" stroke={GL} strokeOpacity={0.45} strokeWidth={1.5} />
      ))}
      {c.b.pk.map((p) => (
        <motion.path
          key={`${c.k}-${p.e}`}
          d={P[p.e]}
          fill="none"
          stroke={GL}
          strokeWidth={2}
          initial={c.reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: p.at / 1000, duration: p.dur / 1000, ease: TRAVEL }}
        />
      ))}
    </svg>
  )
}

function Packets({ c }: { c: Ctx }) {
  if (c.reduce) return null
  return (
    <>
      {c.b.pk.map((p) => (
        <span
          key={`${c.k}-${p.e}`}
          className="tarch-packet"
          style={{ offsetPath: `path("${P[p.e]}")`, animationDelay: `${p.at}ms`, animationDuration: `${p.dur}ms` }}
          aria-hidden="true"
        />
      ))}
    </>
  )
}

function Log({ c }: { c: Ctx }) {
  const r = R.log
  const lines = BEATS[c.state.pass]
    .slice(0, c.state.beat + 1)
    .flatMap((b, bi) => b.log.map((l, li) => ({ l, key: `${c.state.pass}-${bi}-${li}`, fresh: bi === c.state.beat, n: li })))
    .slice(-7)
  return (
    <div
      style={{
        position: 'absolute',
        left: r.x,
        top: r.y,
        width: r.w,
        height: r.h,
        boxSizing: 'border-box',
        padding: '10px 12px',
        background: CARD,
        boxShadow: REST,
        fontFamily: MONO,
        fontSize: 11,
        lineHeight: '16px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: MUTED, flex: 'none' }}>
        <span>Log</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="tarch-alive" style={{ width: 6, height: 6, background: GL }} />
          {c.state.pass}
        </span>
      </div>
      <div
        style={{
          marginTop: 8,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          gap: 3,
          overflow: 'hidden',
          maskImage: 'linear-gradient(to bottom, transparent, #000 22px)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 22px)',
        }}
      >
        {lines.map(({ l, key, fresh, n }) => (
          <motion.div
            key={key}
            layout={c.reduce ? false : 'position'}
            initial={fresh && !c.reduce ? { opacity: 0, x: -6 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: fresh && !c.reduce ? 0.25 + n * 0.32 : 0, duration: 0.3, layout: { duration: 0.3 } }}
            style={{ display: 'grid', gridTemplateColumns: '52px 1fr', columnGap: 6, flex: 'none' }}
          >
            <span style={{ color: fresh ? G : MUTED }}>{l[0]}</span>
            <span style={{ color: fresh ? INK : PROSE }}>{l[1]}</span>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- the screen ---------------- */

function Screen({ state, api }: { state: State; api: DemoApi }) {
  const reduce = !!useReducedMotion()
  const beats = BEATS[state.pass]
  const c: Ctx = {
    state,
    api,
    b: beats[state.beat],
    prev: beats[state.beat - 1] ?? null,
    k: `${state.pass}/${state.beat}`,
    reduce,
    intro: state.pass === 'parts' && state.beat === 0,
  }
  return (
    <div className="tarch" style={{ position: 'absolute', inset: 0, width: W, height: H, fontFamily: SANS, color: INK }}>
      <Styles />
      <Header c={c} />
      <div style={{ position: 'absolute', left: 24, top: 324, fontFamily: MONO, fontSize: 11, letterSpacing: '0.08em', color: MUTED }}>IN THE BROWSER</div>
      <Droplet c={c} />
      <Staging c={c} />
      <Lane c={c} id="live" r={R.live} label="LIVE" />
      <Edges c={c} />
      <GitHub c={c} />
      <Client c={c} />
      <Admin c={c} />
      <Small c={c} id="worker" r={R.worker} i={7} name="Worker" host="worker.teloa.xyz" sub="Assigned tasks only" />
      <Small c={c} id="visitor" r={R.visitor} i={8} name="Visitor" host="teloa.xyz" sub="Plans, quote form, blog" />
      <Website c={c} />
      <Reverb c={c} />
      <Laravel c={c} />
      <Queue c={c} />
      <Redis c={c} />
      <Postgres c={c} />
      <Spaces c={c} />
      <Stripe c={c} />
      <Mailgun c={c} />
      <OpenRouter c={c} />
      <PostHog c={c} />
      <CalCom c={c} />
      <Log c={c} />
      <Email c={c} />
      <Packets c={c} />
    </div>
  )
}

export default function TeloaArchitectureDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="How Teloa is built and shipped"
      frame="none"
      canvas={{ w: W, h: H }}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
