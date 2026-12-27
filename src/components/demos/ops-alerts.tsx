'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'

import { geist, geistMono, hostGrotesk, serif } from './fonts'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'

/*
 * From an event to a Slack message. One demo, two projects: the product on
 * the left fires the events its analytics code really sends, PostHog in the
 * middle counts everything and forwards only the picked ones, and the
 * private channel on the right receives what PostHog posts. Event names,
 * properties, alert kinds, schedules and limits follow Rostro's
 * the two apps themselves.
 */

type Project = 'rostro' | 'teloa'
type Card = 'moments' | 'errors' | 'hourly' | 'daily'
type XY = { x: number; y: number }

/* ---------------- canvas geometry (px on the 1200×700 canvas) ---------------- */

const W = 1200
const H = 700
const pct = ({ x, y }: XY): Point => ({ x: Math.round((x / W) * 1000) / 10, y: Math.round((y / H) * 1000) / 10 })

const LEFT_X = 24
const LEFT_W = 340
const MID_X = 392
const MID_W = 416
const RIGHT_X = 836
const RIGHT_W = 340
const COL_TOP = 72
const COL_H = 604
const DEV_Y = 76
const DEV_H = 501

// Rostro: a phone drawing a 390×840 screen at 0.58. Teloa: a browser drawing 480×668 at 340/480.
const PHONE = { x: 74, w: 240, inset: 7, scale: 0.58 }
const BROWSER = { bar: 28, scale: LEFT_W / 480 }
const phoneAt = (x: number, y: number): XY => ({ x: PHONE.x + PHONE.inset + x * PHONE.scale, y: DEV_Y + PHONE.inset + y * PHONE.scale })
const browserAt = (x: number, y: number): XY => ({ x: LEFT_X + x * BROWSER.scale, y: DEV_Y + BROWSER.bar + y * BROWSER.scale })

// PostHog card: the event stream and the four things that post to Slack
const ROW_H = 44
const STREAM_TOP = 80
const CARD_TOP: Record<Card, number> = { moments: 304, errors: 402, hourly: 468, daily: 534 }
const CARD_HEIGHT: Record<Card, number> = { moments: 92, errors: 60, hourly: 60, daily: 60 }
const cardMid = (c: Card) => COL_TOP + CARD_TOP[c] + CARD_HEIGHT[c] / 2
const ROW_Y = COL_TOP + STREAM_TOP + ROW_H / 2
const SLACK_IN: XY = { x: RIGHT_X + 64, y: 588 }

/* Camera framings: `zoom` is what desktop shows, `phone` is where a phone's follow camera aims. */
type Aim = { zoom: { scale: number; at: Point }; phone: Point }
/** An alert card in the PostHog column with its Slack message beside it; the whole card on a phone. */
const CARD_AND_POST = (y: number): Aim => ({ zoom: { scale: 1.45, at: pct({ x: 786, y }) }, phone: pct({ x: 640, y }) })
/** A Slack message, with the PostHog card that sent it still in frame on desktop. */
const POST_AND_CARD = (y: number): Aim => ({ zoom: { scale: 1.45, at: pct({ x: 786, y }) }, phone: pct({ x: 910, y }) })
/** The device and the event it sends; on a phone, the device and the start of the event. */
const DEVICE_AND_ROW = (y: number): Aim => ({ zoom: { scale: 1.4, at: pct({ x: 428, y }) }, phone: pct({ x: 302, y }) })

/* ---------------- what happens: packets, rows, messages ---------------- */

type Fire = {
  /** Event row it adds to the stream, if any. */
  ev?: string
  /** Message it adds to the channel, if any. */
  msg?: string
  /** Where it starts: a point on the device, or the card that sends it. */
  from: XY | 'card'
  card: Card
  /** Seconds after the step starts. */
  delay?: number
}

type Packet = { key: string; label: string; error: boolean; xs: number[]; ys: number[]; times: number[]; dur: number; delay: number }

type State = {
  id: string
  clock: string
  tomorrow: boolean
  screen: string
  then?: string
  thenAt: number
  events: string[]
  messages: string[]
  enter: Record<string, number>
  packets: Packet[]
  lit: { card: Card; at: number }[]
  chip: { name: string; at: number } | null
  errorKind: number | null
  hour: 'none' | 'counting' | 'sent' | 'quiet'
  expand: string | null
  privacy: boolean
  asleep: boolean
  all: boolean
}

type Ev = { name: string; props: string; meta: string; time: string; route: 'slack' | 'count' | 'error'; detail?: string }
type Msg = { kind: 'moment' | 'error' | 'hourly' | 'daily'; time: string; text: string; sub?: string[] }

type Spec = {
  id: string
  label: string
  clock: string
  tomorrow?: boolean
  screen: string
  then?: string
  thenAt?: number
  cursor?: Point | null
  click?: boolean
  zoom?: { scale: number; at: Point }
  phone?: Point
  hold?: number
  fire?: Fire[]
  /** Cards to keep lit without anything moving. */
  light?: Card[]
  expand?: string
  privacy?: boolean
  asleep?: boolean
  all?: boolean
}

/** Turns the script into stage steps, carrying the stream and the channel forward. */
function build(specs: Spec[], events: Record<string, Ev>, start: string[], dashboard: string): DemoStep<State>[] {
  let stream = [...start]
  let channel: string[] = []
  let hour: State['hour'] = 'none'
  let errorSeen = false
  return specs.map((s) => {
    const enter: Record<string, number> = {}
    const packets: Packet[] = []
    const lit: State['lit'] = []
    let chip: State['chip'] = null
    let errorKind: number | null = errorSeen && !s.tomorrow ? 0 : null
    ;(s.light ?? []).forEach((card) => lit.push({ card, at: 0 }))
    ;(s.fire ?? []).forEach((f, i) => {
      const d = f.delay ?? 0
      const cy = cardMid(f.card)
      const ev = f.ev ? events[f.ev] : undefined
      const label = ev?.name ?? (f.card === 'hourly' ? 'errors in the last hour' : dashboard)
      const error = f.card === 'errors' || f.card === 'hourly'
      if (f.from === 'card') {
        packets.push({ key: `${s.id}-${i}`, label, error, dur: 1.1, delay: d, times: [0, 0.6, 0.85, 1], xs: [MID_X + 30, MID_X + MID_W - 14, RIGHT_X + 4, SLACK_IN.x], ys: [cy, cy, SLACK_IN.y, SLACK_IN.y] })
        lit.push({ card: f.card, at: d })
        if (f.msg) enter[f.msg] = d + 1.1
      } else if (!f.msg) {
        packets.push({ key: `${s.id}-${i}`, label, error, dur: 0.85, delay: d, times: [0, 0.8, 1], xs: [f.from.x, MID_X - 6, MID_X + 26], ys: [f.from.y, ROW_Y, ROW_Y] })
        if (f.ev) enter[f.ev] = d + 0.85
        lit.push({ card: f.card, at: d + 1 })
      } else {
        packets.push({
          key: `${s.id}-${i}`,
          label,
          error,
          dur: 2,
          delay: d,
          times: [0, 0.28, 0.34, 0.5, 0.74, 0.88, 1],
          xs: [f.from.x, MID_X - 6, MID_X + 26, MID_X + 30, MID_X + MID_W - 14, RIGHT_X + 4, SLACK_IN.x],
          ys: [f.from.y, ROW_Y, ROW_Y, cy, cy, SLACK_IN.y, SLACK_IN.y],
        })
        if (f.ev) enter[f.ev] = d + 0.68
        enter[f.msg] = d + 2
        lit.push({ card: f.card, at: d + 1 })
        if (f.card === 'moments' && ev) chip = { name: ev.name, at: d + 1 }
        if (f.card === 'errors') {
          errorKind = d + 1
          errorSeen = true
        }
      }
      if (f.ev) stream = [f.ev, ...stream]
      if (f.msg) channel = [...channel, f.msg]
      if (f.card === 'errors') hour = 'counting'
      if (f.card === 'hourly') hour = 'sent'
    })
    if (s.tomorrow) hour = 'quiet'
    return {
      label: s.label,
      cursor: s.cursor,
      click: s.click,
      zoom: s.zoom,
      phone: s.phone,
      hold: s.hold,
      state: {
        id: s.id,
        clock: s.clock,
        tomorrow: !!s.tomorrow,
        screen: s.screen,
        then: s.then,
        thenAt: s.thenAt ?? 1700,
        events: stream,
        messages: channel,
        enter,
        packets,
        lit,
        chip,
        errorKind,
        hour,
        expand: s.expand ?? null,
        privacy: !!s.privacy,
        asleep: !!s.asleep,
        all: !!s.all,
      },
    }
  })
}

/* ---------------- the two projects ---------------- */

type Data = {
  name: string
  title: string
  accent: string
  channel: string
  dashboard: string
  charts: number
  momentCount: number
  chips: string[]
  device: string
  hours: [string, string, string]
  quietHours: [string, string, string]
  replayLine: string
  events: Record<string, Ev>
  messages: Record<string, Msg>
  steps: DemoStep<State>[]
}

// Rostro targets, in the phone screen's own 390×840 points
const R_GOOGLE = phoneAt(195, 436)
const R_TRIAL = phoneAt(195, 716)
const R_GENERATE = phoneAt(195, 740)
const R_PHONE_MID = phoneAt(300, 420)

const ROSTRO_EVENTS: Record<string, Ev> = {
  open: { name: 'app_opened', props: 'no properties', meta: 'iPhone · Lagos, NG', time: '14:01', route: 'count' },
  signup: { name: 'sign_up_completed', props: 'method: google', meta: 'iPhone · Lagos, NG', time: '14:06', route: 'slack' },
  pro: { name: 'purchase_completed', props: 'plan: quarterly · source: onboarding', meta: 'iPhone · Lagos, NG', time: '14:09', route: 'slack' },
  script: { name: 'script_generated', props: 'source: idea · length_seconds: 60', meta: 'iPhone · Lagos, NG', time: '14:15', route: 'count' },
  exportFail: { name: 'video_export_failed', props: 'quality: 1080p', meta: 'iPhone · Lagos, NG', time: '14:21', route: 'slack' },
  crash: { name: '$exception', props: 'where: export', meta: 'Error tracking', time: '14:21', route: 'error' },
}

const ROSTRO_MESSAGES: Record<string, Msg> = {
  signup: { kind: 'moment', time: '14:06', text: 'Rostro: sign up completed' },
  pro: { kind: 'moment', time: '14:09', text: 'Rostro: purchase completed' },
  exportFail: { kind: 'moment', time: '14:21', text: 'Rostro: video export failed' },
  crash: { kind: 'error', time: '14:21', text: 'New kind of error', sub: ['Error: The operation could not be completed', 'where: export'] },
  hourly: { kind: 'hourly', time: '15:00', text: 'Errors in the last hour', sub: ['1 error, 14:00 to 15:00'] },
  daily: { kind: 'daily', time: '09:00', text: 'Rostro overview', sub: ['Daily report · 12 charts'] },
}

const ROSTRO: Data = {
  name: 'Rostro',
  title: 'Rostro: from an app event to a Slack message',
  accent: '#DCFB6E',
  channel: 'rostro-reports',
  dashboard: 'Rostro overview',
  charts: 12,
  momentCount: 10,
  chips: ['sign_up_completed', 'purchase_completed', 'script_failed', 'video_export_failed', 'account_deleted'],
  device: 'Rostro app · store build',
  hours: ['12:00', '13:00', '14:00'],
  quietHours: ['06:00', '07:00', '08:00'],
  replayLine: 'Replay hides every word and picture.',
  events: ROSTRO_EVENTS,
  messages: ROSTRO_MESSAGES,
  steps: build(
    [
      {
        id: 'r1',
        label: 'Three stops: the Rostro app, PostHog, and #rostro-reports, a private Slack channel PostHog posts to.',
        clock: '14:02',
        screen: 'signup',
        cursor: pct({ x: 346, y: 452 }),
        hold: 2600,
      },
      {
        id: 'r2',
        label: 'Signing up sends sign_up_completed with one label, the sign-in method, under a random id made on the phone.',
        clock: '14:06',
        screen: 'signup',
        then: 'paywall',
        cursor: pct(R_GOOGLE),
        click: true,
        hold: 3400,
        fire: [{ ev: 'signup', msg: 'signup', from: R_GOOGLE, card: 'moments' }],
      },
      {
        id: 'r3',
        label: "It's on the instant list, so it posts at once: the event's name and a link, never a name or email.",
        clock: '14:06',
        screen: 'paywall',
        cursor: pct({ x: 948, y: 604 }),
        ...POST_AND_CARD(500),
        hold: 2800,
      },
      {
        id: 'r4',
        label: 'Starting Pro sends purchase_completed with the plan and where the paywall opened. It posts at once too.',
        clock: '14:09',
        screen: 'paywall',
        then: 'setup',
        cursor: pct(R_TRIAL),
        click: true,
        zoom: { scale: 1, at: { x: 50, y: 50 } },
        hold: 3200,
        fire: [{ ev: 'pro', msg: 'pro', from: R_TRIAL, card: 'moments' }],
      },
      {
        id: 'r5',
        label: "script_generated is counted for the dashboard, but it isn't on the instant list, so nothing is posted.",
        clock: '14:15',
        screen: 'generating',
        cursor: pct(R_GENERATE),
        click: true,
        zoom: { scale: 1.7, at: pct({ x: 600, y: 300 }) },
        hold: 3200,
        fire: [{ ev: 'script', from: R_GENERATE, card: 'daily' }],
      },
      {
        id: 'r6',
        label: 'Later an export fails. video_export_failed posts at once, and the error report opens an issue in PostHog.',
        clock: '14:21',
        screen: 'exporting',
        then: 'failed',
        thenAt: 1200,
        cursor: null,
        zoom: { scale: 1, at: { x: 50, y: 50 } },
        hold: 3900,
        fire: [
          { ev: 'exportFail', msg: 'exportFail', from: R_PHONE_MID, card: 'moments', delay: 1.25 },
          { ev: 'crash', msg: 'crash', from: R_PHONE_MID, card: 'errors', delay: 1.6 },
        ],
      },
      {
        id: 'r7',
        label: 'Error alerts post at once for a new kind of error, one that comes back after a fix, or a sudden spike.',
        clock: '14:21',
        screen: 'failed',
        cursor: pct({ x: 466, y: 522 }),
        light: ['errors'],
        ...CARD_AND_POST(520),
        hold: 3000,
      },
      {
        id: 'r8',
        label: 'Each finished hour is checked. 14:00 to 15:00 had one error, so the count posts; quiet hours post nothing.',
        clock: '15:00',
        screen: 'failed',
        cursor: pct({ x: 700, y: 584 }),
        ...CARD_AND_POST(560),
        hold: 3200,
        fire: [{ msg: 'hourly', from: 'card', card: 'hourly' }],
      },
      {
        id: 'r9',
        label: "Session replay shows every word and picture as a grey block, and the recorder isn't recorded at all.",
        clock: '15:04',
        screen: 'replay',
        cursor: null,
        zoom: { scale: 1.6, at: pct({ x: 194, y: 340 }) },
        hold: 3200,
        privacy: true,
      },
      {
        id: 'r10',
        label: 'Every day at 9:00 Lagos time (08:00 UTC), PostHog posts the whole Rostro overview board: all 12 charts.',
        clock: '09:00',
        tomorrow: true,
        screen: 'lock',
        ...POST_AND_CARD(560),
        hold: 3400,
        asleep: true,
        fire: [{ msg: 'daily', from: 'card', card: 'daily' }],
      },
      {
        id: 'r11',
        label: "All on PostHog's free plan: up to 10,000 instant messages a month, and 2 of its 5 hourly alerts for both apps.",
        clock: '09:00',
        tomorrow: true,
        screen: 'lock',
        zoom: { scale: 1, at: { x: 50, y: 50 } },
        hold: 3400,
        asleep: true,
        all: true,
      },
    ],
    ROSTRO_EVENTS,
    ['open'],
    'Rostro overview',
  ),
}

// Teloa targets, in the browser page's own 480×668 points
const T_BOOK = browserAt(240, 328)
const T_CONTINUE = browserAt(240, 543)
const T_PROCEED = browserAt(390, 520)
const T_ACCEPT = browserAt(322, 416)
const T_PAY = browserAt(240, 582)
const T_PAGE_MID = browserAt(380, 300)

const TELOA_EVENTS: Record<string, Ev> = {
  view: { name: '$pageview', props: 'teloa.xyz/', meta: 'Website · Lagos, NG', time: '10:09', route: 'count' },
  book: { name: 'book_a_call_clicked', props: 'from: intro_call', meta: 'Website · Lagos, NG', time: '10:12', route: 'slack' },
  signup: { name: 'sign_up_completed', props: 'area: app · site_env: live', meta: 'Client app', time: '10:31', route: 'slack', detail: 'distinct_id: live-client-128' },
  request: { name: 'request_sent', props: 'type: plan', meta: 'Client app', time: '10:38', route: 'slack' },
  quote: { name: 'quote_accepted', props: 'area: app', meta: 'Client app', time: '11:52', route: 'slack' },
  paid: { name: 'project_paid', props: 'area: app', meta: 'Client app', time: '12:05', route: 'slack' },
  crash: { name: '$exception', props: 'TypeError: Failed to fetch', meta: 'Error tracking', time: '12:40', route: 'error' },
}

const TELOA_MESSAGES: Record<string, Msg> = {
  book: { kind: 'moment', time: '10:12', text: 'Teloa: book a call clicked' },
  signup: { kind: 'moment', time: '10:31', text: 'Teloa: sign up completed' },
  request: { kind: 'moment', time: '10:38', text: 'Teloa: request sent' },
  quote: { kind: 'moment', time: '11:52', text: 'Teloa: quote accepted' },
  paid: { kind: 'moment', time: '12:05', text: 'Teloa: project paid' },
  crash: { kind: 'error', time: '12:40', text: 'New kind of error', sub: ['TypeError: Failed to fetch', 'app.teloa.xyz/custom-requests'] },
  hourly: { kind: 'hourly', time: '13:00', text: 'Errors in the last hour', sub: ['1 error, 12:00 to 13:00'] },
  daily: { kind: 'daily', time: '09:00', text: 'Teloa overview', sub: ['Daily report · 14 charts'] },
}

const TELOA: Data = {
  name: 'Teloa',
  title: 'Teloa: from a website or app event to a Slack message',
  accent: '#4ADE80',
  channel: 'teloa-reports',
  dashboard: 'Teloa overview',
  charts: 14,
  momentCount: 15,
  chips: ['book_a_call_clicked', 'sign_up_completed', 'request_sent', 'quote_accepted', 'project_paid', 'plan_bought'],
  device: 'Website and client app',
  hours: ['10:00', '11:00', '12:00'],
  quietHours: ['06:00', '07:00', '08:00'],
  replayLine: 'Replay turns words to stars, pictures to grey.',
  events: TELOA_EVENTS,
  messages: TELOA_MESSAGES,
  steps: build(
    [
      {
        id: 't1',
        label: 'Three stops: teloa.xyz and the client app, PostHog, and #teloa-reports, a private Slack channel.',
        clock: '10:10',
        screen: 'site',
        cursor: pct({ x: 376, y: 452 }),
        hold: 2400,
      },
      {
        id: 't2',
        label: 'A visitor taps Book a call. The site sends book_a_call_clicked with where it was tapped, and it posts at once.',
        clock: '10:12',
        screen: 'cal',
        then: 'register',
        thenAt: 1900,
        cursor: pct(T_BOOK),
        click: true,
        ...DEVICE_AND_ROW(350),
        hold: 3400,
        fire: [{ ev: 'book', msg: 'book', from: T_BOOK, card: 'moments' }],
      },
      {
        id: 't3',
        label: 'Finishing sign-up sends sign_up_completed from the client app. The admin and worker apps send nothing.',
        clock: '10:31',
        screen: 'register',
        then: 'request',
        cursor: pct(T_CONTINUE),
        click: true,
        ...DEVICE_AND_ROW(350),
        hold: 3200,
        fire: [{ ev: 'signup', msg: 'signup', from: T_CONTINUE, card: 'moments' }],
      },
      {
        id: 't4',
        label: 'In PostHog the client is an account number, live-client-128: no names, emails, request titles or files.',
        clock: '10:31',
        screen: 'request',
        cursor: pct({ x: 748, y: 204 }),
        zoom: { scale: 2, at: pct({ x: 600, y: 196 }) },
        expand: 'signup',
        hold: 2800,
      },
      {
        id: 't5',
        label: 'Sending a request adds request_sent with its type, plan or custom. The title and brief never leave the app.',
        clock: '10:38',
        screen: 'submitted',
        then: 'quote',
        cursor: pct(T_PROCEED),
        click: true,
        zoom: { scale: 1, at: { x: 50, y: 50 } },
        hold: 3200,
        fire: [{ ev: 'request', msg: 'request', from: T_PROCEED, card: 'moments' }],
      },
      {
        id: 't6',
        label: 'Accepting the $29,000 quote sends quote_accepted with nothing else attached: no amount, no title.',
        clock: '11:52',
        screen: 'awaiting',
        then: 'pay',
        cursor: pct(T_ACCEPT),
        click: true,
        ...DEVICE_AND_ROW(350),
        hold: 3200,
        fire: [{ ev: 'quote', msg: 'quote', from: T_ACCEPT, card: 'moments' }],
      },
      {
        id: 't7',
        label: 'Paying the invoice sends project_paid once for the request, so the channel knows the project has started.',
        clock: '12:05',
        screen: 'paid',
        cursor: pct(T_PAY),
        click: true,
        ...DEVICE_AND_ROW(350),
        hold: 3200,
        fire: [{ ev: 'paid', msg: 'paid', from: T_PAY, card: 'moments' }],
      },
      {
        id: 't8',
        label: 'A browser error reaches error tracking with any email address in it replaced, and a new kind posts an alert.',
        clock: '12:40',
        screen: 'paid',
        cursor: pct({ x: 466, y: 522 }),
        ...CARD_AND_POST(440),
        hold: 3600,
        fire: [{ ev: 'crash', msg: 'crash', from: T_PAGE_MID, card: 'errors', delay: 0.2 }],
      },
      {
        id: 't9',
        label: 'Each finished hour is checked. 12:00 to 13:00 had one error, so the count posts; quiet hours post nothing.',
        clock: '13:00',
        screen: 'paid',
        cursor: pct({ x: 700, y: 584 }),
        ...CARD_AND_POST(560),
        hold: 3000,
        fire: [{ msg: 'hourly', from: 'card', card: 'hourly' }],
      },
      {
        id: 't10',
        label: 'A replay turns every word into stars and every picture into a grey box. Only labels and tabs stay readable.',
        clock: '13:06',
        screen: 'replay',
        cursor: null,
        zoom: { scale: 1.6, at: pct({ x: 194, y: 330 }) },
        hold: 3200,
        privacy: true,
      },
      {
        id: 't11',
        label: 'Every day at 9:00 Lagos time (08:00 UTC), PostHog posts the whole Teloa overview board: all 14 charts.',
        clock: '09:00',
        tomorrow: true,
        screen: 'paid',
        ...POST_AND_CARD(560),
        hold: 3400,
        asleep: true,
        fire: [{ msg: 'daily', from: 'card', card: 'daily' }],
      },
      {
        id: 't12',
        label: "All on PostHog's free plan: 10,000 instant messages a month, and 2 of its 5 hourly alerts, shared with Rostro.",
        clock: '09:00',
        tomorrow: true,
        screen: 'paid',
        zoom: { scale: 1, at: { x: 50, y: 50 } },
        hold: 3400,
        asleep: true,
        all: true,
      },
    ],
    TELOA_EVENTS,
    ['view'],
    'Teloa overview',
  ),
}

const PROJECTS: Record<Project, Data> = { rostro: ROSTRO, teloa: TELOA }

/* ---------------- shared bits ---------------- */

const EASE = [0.22, 1, 0.36, 1] as const
const mono = geistMono.style.fontFamily
const ink = 'var(--color-ink)'
const muted = 'var(--color-muted)'
const line = 'var(--color-line)'
const RED = '#FF453A'
const tint = (c: string, p: number) => `color-mix(in srgb, ${c} ${p}%, transparent)`

/** Goes to a step when the visitor clicks a part of the scene. */
function Hit({ to, api, style, children, label }: { to: number; api: DemoApi; style: CSSProperties; children?: ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => api.go(to)}
      style={{ position: 'absolute', display: 'block', padding: 0, margin: 0, border: 0, background: 'transparent', cursor: 'pointer', font: 'inherit', color: 'inherit', textAlign: 'left', ...style }}
    >
      {children}
    </button>
  )
}

/** A short in-place switch to the next screen, so the next tap has its target. */
function usePhase(id: string, then: string | undefined, at: number) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState({ id, late: false })
  if (phase.id !== id) setPhase({ id, late: false })
  useEffect(() => {
    if (!then || reduce) return
    const t = setTimeout(() => setPhase((p) => (p.id === id ? { id, late: true } : p)), at)
    return () => clearTimeout(t)
  }, [id, then, at, reduce])
  // With reduced motion nothing moves, so the step shows where it ends up.
  if (reduce) return then ?? null
  return phase.id === id && phase.late && then ? then : null
}

/* What a session replay shows: blocks (Rostro) or stars (Teloa). */
type Mask = 'none' | 'blocks' | 'stars'
const MaskCtx = createContext<Mask>('none')
const BLOCK: CSSProperties = { color: 'transparent', background: '#3A3A3A', borderRadius: 4, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }

function Tx({ children, keep }: { children: string; keep?: boolean }) {
  const mask = useContext(MaskCtx)
  if (mask === 'stars' && !keep) return <>{children.replace(/\S/g, '*')}</>
  if (mask === 'blocks') return <span style={BLOCK}>{children}</span>
  return <>{children}</>
}

function Pic({ src, style }: { src: string; style: CSSProperties }) {
  const mask = useContext(MaskCtx)
  if (mask !== 'none') return <div style={{ ...style, background: '#3A3A3A' }} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" style={{ ...style, objectFit: 'cover' }} />
}

function Glyph({ name, size = 14, color = 'currentColor' }: { name: string; size?: number; color?: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      {name === 'lock' ? (
        <>
          <rect x="5" y="11" width="14" height="9" rx="2.5" fill={color} />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" {...p} />
        </>
      ) : name === 'eye' ? (
        <>
          <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" {...p} />
          <circle cx="12" cy="12" r="2.6" fill={color} />
        </>
      ) : name === 'check' ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" {...p} strokeWidth={2.6} />
      ) : name === 'back' ? (
        <path d="M15 5l-7 7 7 7" {...p} strokeWidth={2.4} />
      ) : name === 'close' ? (
        <path d="M6 6l12 12M18 6L6 18" {...p} strokeWidth={2.4} />
      ) : name === 'apple' ? (
        <path
          d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.6 0-3 .9-3.8 2.3-1.6 2.8-.4 6.9 1.2 9.2.8 1.1 1.7 2.3 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.6zM14.1 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"
          fill={color}
        />
      ) : name === 'google' ? (
        <>
          <path d="M21 12.2c0-.7-.1-1.4-.2-2H12v3.8h5c-.2 1.2-.9 2.2-1.9 2.9v2.4h3.1c1.8-1.7 2.8-4.1 2.8-7.1z" fill="#4285F4" />
          <path d="M12 21.5c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5c1.6 3.1 4.8 5.2 8.5 5.2z" fill="#34A853" />
          <path d="M6.7 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.7H3.5C2.8 9 2.5 10.5 2.5 12s.3 3 1 4.3l3.2-2.5z" fill="#FBBC05" />
          <path d="M12 6.3c1.4 0 2.6.5 3.6 1.4l2.7-2.7C16.7 3.5 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.5 7.7l3.2 2.5C7.4 8 9.5 6.3 12 6.3z" fill="#EA4335" />
        </>
      ) : name === 'mail' ? (
        <>
          <rect x="3" y="5.5" width="18" height="13" rx="3" {...p} />
          <path d="M4 7.5l8 5.5 8-5.5" {...p} />
        </>
      ) : name === 'chev' ? (
        <path d="M7 10l5 5 5-5" {...p} strokeWidth={2.2} />
      ) : name === 'cal' ? (
        <>
          <rect x="4" y="5.5" width="16" height="14" rx="1" {...p} />
          <path d="M4 10h16M9 3.5v4M15 3.5v4" {...p} />
        </>
      ) : (
        <path d="M12 3v18M3 12h18" {...p} />
      )}
    </svg>
  )
}

/* ---------------- Rostro phone ---------------- */

const R = { bg: '#0B0B0B', surface: '#161616', raised: '#202020', text: '#FFFFFF', text2: '#9C9C9C', text3: '#646464', lime: '#DCFB6E' }
const METAL = 'linear-gradient(180deg, #FFFFFF 0%, #C4CAD1 30%, #F6F8FA 50%, #AEB5BE 78%, #ECEFF2 100%)'
const display: CSSProperties = { fontFamily: hostGrotesk.style.fontFamily, fontWeight: 800 }

function StatusBar({ time }: { time: string }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 30px 0 40px', fontWeight: 600, fontSize: 17, color: R.text }}>
      <span>{time}</span>
      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={i * 4.6} y={9 - i * 3} width="3.2" height={3 + i * 3} rx="1" fill="#fff" />
          ))}
        </svg>
        <svg width="26" height="13" viewBox="0 0 26 13" aria-hidden="true">
          <rect x="0.5" y="0.5" width="22" height="12" rx="3.5" fill="none" stroke="#fff" strokeOpacity=".4" />
          <rect x="2.5" y="2.5" width="16" height="8" rx="2" fill="#fff" />
          <rect x="24" y="4.5" width="1.5" height="4" rx=".75" fill="#fff" fillOpacity=".4" />
        </svg>
      </span>
    </div>
  )
}

function Header({ title }: { title: string }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 56, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 17 }}>
      <span style={{ position: 'absolute', left: 20, display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 999, background: R.raised }}>
        <Glyph name="back" size={20} color="#fff" />
      </span>
      <Tx>{title}</Tx>
    </div>
  )
}

const pill = (top: number, bg: string, color: string): CSSProperties => ({ position: 'absolute', left: 20, width: 350, top, height: 56, borderRadius: 999, background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 17 })

function SignUp() {
  return (
    <>
      <Header title="Create your account" />
      <div style={{ position: 'absolute', left: 24, right: 24, top: 132, ...display, fontSize: 40, lineHeight: '44px', letterSpacing: -0.6 }}>Start making videos</div>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 230, fontSize: 17, lineHeight: '24px', color: R.text2 }}>One account for your scripts, takes and edits.</div>
      {(
        [
          ['apple', 'Continue with Apple', 340],
          ['google', 'Continue with Google', 408],
          ['mail', 'Continue with email', 476],
        ] as const
      ).map(([icon, text, top]) => (
        <div key={icon} style={pill(top, R.raised, R.text)}>
          <span style={{ position: 'absolute', left: 22 }}>
            <Glyph name={icon} size={22} color="#fff" />
          </span>
          {text}
        </div>
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 730, textAlign: 'center', fontWeight: 600, fontSize: 15 }}>I already have an account</div>
      <div style={{ position: 'absolute', left: 50, right: 50, top: 762, textAlign: 'center', fontSize: 14, lineHeight: '20px', color: R.text3 }}>By continuing, you agree to our Terms of Service and Privacy Policy.</div>
    </>
  )
}

function Paywall() {
  const benefits = [
    'AI scripts from any trend, post, hook or idea of your own, 100 credits every month',
    'Unlimited teleprompter and Follow my voice',
    'Unlimited recording, editing and auto-captions',
    'Unlimited 1080p exports, no watermark',
  ]
  return (
    <>
      <span style={{ position: 'absolute', left: 20, top: 62, display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 999, background: R.raised }}>
        <Glyph name="close" size={18} color="#fff" />
      </span>
      <span style={{ position: 'absolute', right: 24, top: 72, fontWeight: 600, fontSize: 15, color: R.text2 }}>Restore</span>
      <span style={{ position: 'absolute', left: 24, top: 120, padding: '5px 12px', borderRadius: 999, background: R.raised, fontWeight: 600, fontSize: 13 }}>Rostro Pro</span>
      <div style={{ position: 'absolute', left: 24, top: 158, ...display, fontSize: 52, lineHeight: '54px', letterSpacing: -1, background: METAL, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
        Record more.
        <br />
        Write less.
      </div>
      <div style={{ position: 'absolute', left: 24, right: 28, top: 290, display: 'grid', gap: 12 }}>
        {benefits.map((b) => (
          <div key={b} style={{ display: 'flex', gap: 10, fontSize: 14, lineHeight: '20px', color: R.text2 }}>
            <span style={{ marginTop: 1 }}>
              <Glyph name="check" size={18} color={R.lime} />
            </span>
            {b}
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 20, width: 350, top: 474, height: 76, borderRadius: 24, background: R.raised, padding: '14px 18px', boxShadow: `inset 0 0 0 2px ${R.lime}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 17 }}>
          Quarterly
          <span style={{ padding: '2px 8px', borderRadius: 999, background: R.lime, color: '#0B0B0B', fontSize: 12 }}>Save 25%</span>
          <span style={{ marginLeft: 'auto' }}>$5.99 / month</span>
        </div>
        <div style={{ fontSize: 13, color: R.text2, marginTop: 4 }}>$17.97 billed every 3 months</div>
      </div>
      <div style={{ position: 'absolute', left: 20, width: 350, top: 560, height: 60, borderRadius: 24, background: R.surface, padding: '0 18px', display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: 17 }}>
        Monthly
        <span style={{ marginLeft: 'auto' }}>$7.99 / month</span>
      </div>
      <div style={{ ...pill(688, METAL, '#0B0B0B') }}>Start 3-day free trial</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 756, textAlign: 'center', fontSize: 14, color: R.text2 }}>3 days free, then $17.97 every 3 months.</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 782, textAlign: 'center', fontSize: 13, color: R.text3 }}>Renews automatically. Terms · Privacy</div>
    </>
  )
}

function Setup() {
  const chip = (t: string, on: boolean) => (
    <span key={t} style={{ padding: '8px 16px', borderRadius: 999, background: on ? R.lime : R.raised, color: on ? '#0B0B0B' : R.text, fontWeight: 600, fontSize: 15 }}>
      <Tx>{t}</Tx>
    </span>
  )
  return (
    <>
      <Header title="New script" />
      <div style={{ position: 'absolute', left: 24, top: 120, fontWeight: 600, fontSize: 15, color: R.text2 }}>
        <Tx>Based on</Tx>
      </div>
      <div style={{ position: 'absolute', left: 20, width: 350, top: 146, height: 84, borderRadius: 24, background: R.surface, display: 'flex', gap: 14, alignItems: 'center', padding: '0 16px' }}>
        <Pic src="/demos/rostro/idea-cafe.webp" style={{ width: 40, height: 56, borderRadius: 8, flex: 'none' }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, color: R.text2 }}>
            <Tx>Trending idea</Tx>
          </div>
          <div style={{ fontWeight: 600, fontSize: 15, lineHeight: '20px', marginTop: 2 }}>
            <Tx>What a barista orders on their day off</Tx>
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 24, top: 252, fontWeight: 600, fontSize: 15 }}>
        <Tx>Topic</Tx>
      </div>
      <div style={{ position: 'absolute', left: 20, width: 350, top: 278, height: 76, borderRadius: 16, background: R.surface, padding: '14px 16px', fontSize: 17, lineHeight: '24px' }}>
        <Tx>What a barista orders on their day off</Tx>
      </div>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 364, fontSize: 13, color: R.text3 }}>
        <Tx>Your angle on this idea. Edit it to make it yours.</Tx>
      </div>
      <div style={{ position: 'absolute', left: 24, top: 404, fontWeight: 600, fontSize: 15 }}>
        <Tx>Length</Tx>
      </div>
      <div style={{ position: 'absolute', left: 20, top: 432, display: 'flex', gap: 8 }}>{['15 s', '30 s', '60 s', '90 s', '3 min'].map((t) => chip(t, t === '60 s'))}</div>
      <div style={{ position: 'absolute', left: 24, top: 482, fontSize: 13, color: R.text2 }}>
        <Tx>About 150 words</Tx>
      </div>
      <div style={{ position: 'absolute', left: 24, top: 520, fontWeight: 600, fontSize: 15 }}>
        <Tx>Tone</Tx>
      </div>
      <div style={{ position: 'absolute', left: 20, top: 548, display: 'flex', gap: 8 }}>{['Casual', 'Educational', 'Funny'].map((t) => chip(t, t === 'Casual'))}</div>
      <div style={pill(712, R.lime, '#0B0B0B')}>
        <Tx>Generate script</Tx>
        <span style={{ position: 'absolute', right: 22, fontSize: 14, opacity: 0.7 }}>
          <Tx>✦ 2 credits</Tx>
        </span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 782, textAlign: 'center', fontSize: 13, color: R.text2 }}>
        <Tx>You have 10 credits</Tx>
      </div>
    </>
  )
}

function Generating() {
  const reduce = useReducedMotion()
  const steps = ['Reading the trend', 'Writing the hook', 'Building the body', 'Adding the caption and hashtags']
  return (
    <>
      <div style={{ position: 'absolute', left: 120, top: 150, width: 150, height: 150 }}>
        <motion.div
          style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 0deg, #2F5BFF, #5B8CFF, #8B7BFF, #C28CF5, #EE8FD2, #9FD3FF, #DDF3B4, #2F5BFF)', filter: 'blur(16px)', opacity: 0.9 }}
          animate={reduce ? undefined : { rotate: 360, scale: [1, 1.07, 1] }}
          transition={{ rotate: { duration: 6, repeat: Infinity, ease: 'linear' }, scale: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } }}
        />
        <div style={{ position: 'absolute', inset: 34, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #fff, rgba(255,255,255,.2) 70%)', filter: 'blur(4px)' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 350, textAlign: 'center', fontWeight: 600, fontSize: 22, lineHeight: '28px' }}>Writing your script</div>
      <div style={{ position: 'absolute', left: 30, right: 30, top: 386, textAlign: 'center', fontSize: 14, color: R.text2 }}>What a barista orders on their day off</div>
      <div style={{ position: 'absolute', left: 70, top: 446, display: 'grid', gap: 18 }}>
        {steps.map((t, i) => (
          <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 16 }}>
            <span style={{ position: 'relative', width: 24, height: 24, borderRadius: 999, background: R.raised, flex: 'none' }}>
              <motion.span
                style={{ position: 'absolute', inset: 0, borderRadius: 999, background: R.lime, display: 'grid', placeItems: 'center' }}
                initial={reduce ? false : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: reduce ? 0 : 0.35 + i * 0.6, type: 'spring', stiffness: 420, damping: 22 }}
              >
                <Glyph name="check" size={14} color="#0B0B0B" />
              </motion.span>
            </span>
            <motion.span initial={reduce ? false : { color: R.text3 }} animate={{ color: R.text }} transition={{ delay: reduce ? 0 : i * 0.6, duration: 0.3 }}>
              {t}
            </motion.span>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 40, right: 40, top: 690, textAlign: 'center', fontSize: 14, lineHeight: '20px', color: R.text2 }}>About 10 seconds. If it fails, you won&apos;t be charged.</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 752, textAlign: 'center', fontWeight: 600, fontSize: 15 }}>Cancel</div>
    </>
  )
}

function useCountUp(to: number, ms: number) {
  const reduce = useReducedMotion()
  const [v, setV] = useState(0)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, reduce])
  return reduce ? to : v
}

function Exporting() {
  const reduce = useReducedMotion()
  const n = useCountUp(64, 1100)
  return (
    <>
      <div style={{ position: 'absolute', left: 40, width: 310, top: 96, height: 462, borderRadius: 24, overflow: 'hidden', background: 'linear-gradient(160deg, #8a5a3c, #3b2a22 55%, #1b1410)' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(70% 45% at 50% 38%, rgba(255,214,170,.55), transparent 70%)' }} />
        <motion.div
          style={{ position: 'absolute', top: 0, bottom: 0, right: 0, background: 'rgba(11,11,11,.72)', boxShadow: `inset 2px 0 0 ${R.lime}` }}
          initial={reduce ? false : { left: '0%' }}
          animate={{ left: '64%' }}
          transition={{ duration: 1.1, ease: EASE }}
        />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 584, textAlign: 'center', ...display, fontSize: 32, lineHeight: '36px' }}>{n}%</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 630, textAlign: 'center', fontSize: 15, color: R.text2 }}>Putting your clips together</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 712, textAlign: 'center', fontSize: 14, color: R.text3 }}>Stay here. Leaving pauses your export.</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 752, textAlign: 'center', fontWeight: 600, fontSize: 15 }}>Cancel</div>
    </>
  )
}

function Failed() {
  return (
    <>
      <div style={{ position: 'absolute', left: 145, top: 250, width: 100, height: 100, borderRadius: 28, background: R.raised, display: 'grid', placeItems: 'center' }}>
        <svg width="46" height="46" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="#FF8A5C" strokeWidth="2" />
          <path d="M12 7.5v5.5" stroke="#FF8A5C" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="16.4" r="1.3" fill="#FF8A5C" />
        </svg>
      </div>
      <div style={{ position: 'absolute', left: 40, right: 40, top: 380, textAlign: 'center', fontSize: 17, lineHeight: '24px', color: R.text2 }}>Your video didn&apos;t export. Try again.</div>
      <div style={{ ...pill(640, 'transparent', R.text), boxShadow: 'inset 0 0 0 1.5px #2E2E2E' }}>Try again</div>
      <div style={pill(708, R.raised, R.text)}>Go back</div>
    </>
  )
}

function Lock() {
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 50% at 50% 110%, rgba(220,251,110,.14), transparent 70%), #050505' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center', fontWeight: 600, fontSize: 92, letterSpacing: -2, color: 'rgba(255,255,255,.92)' }}>9:00</div>
      <div style={{ position: 'absolute', left: 140, right: 140, bottom: 14, height: 5, borderRadius: 3, background: 'rgba(255,255,255,.5)' }} />
    </div>
  )
}

function RostroScreen({ screen, clock }: { screen: string; clock: string }) {
  const body =
    screen === 'signup' ? <SignUp /> : screen === 'paywall' ? <Paywall /> : screen === 'setup' || screen === 'replay' ? <Setup /> : screen === 'generating' ? <Generating /> : screen === 'exporting' ? <Exporting /> : screen === 'failed' ? <Failed /> : <Lock />
  return (
    <MaskCtx.Provider value={screen === 'replay' ? 'blocks' : 'none'}>
      <div style={{ position: 'absolute', inset: 0, background: R.bg, color: R.text, fontFamily: geist.style.fontFamily }}>
        {body}
        {screen === 'lock' ? null : <StatusBar time={clock} />}
        {screen === 'lock' ? null : <div style={{ position: 'absolute', left: 128, right: 128, bottom: 9, height: 5, borderRadius: 3, background: '#fff' }} />}
      </div>
    </MaskCtx.Provider>
  )
}

function RostroDevice({ state, api, idx }: { state: State; api: DemoApi; idx: (id: string) => number }) {
  const reduce = useReducedMotion()
  const late = usePhase(state.id, state.then, state.thenAt)
  const shown = late ?? state.screen
  const t = reduce ? { duration: 0 } : { duration: 0.42, ease: EASE }
  const inner = { left: PHONE.inset, top: PHONE.inset, width: 390 * PHONE.scale, height: 840 * PHONE.scale }
  return (
    <motion.div
      style={{ position: 'absolute', left: PHONE.x, top: DEV_Y, width: PHONE.w, height: DEV_H, borderRadius: 40, background: '#0b0b0b', boxShadow: '0 0 0 1.5px #2b2b2b, 0 24px 50px -24px rgba(0,0,0,.5)' }}
      animate={{ opacity: state.asleep ? 0.55 : 1 }}
      transition={t}
    >
      <div style={{ position: 'absolute', ...inner, borderRadius: 33, overflow: 'hidden', background: R.bg }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 390, height: 840, transform: `scale(${PHONE.scale})`, transformOrigin: '0 0' }}>
          <AnimatePresence initial={false}>
            <motion.div key={shown} style={{ position: 'absolute', inset: 0 }} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={t}>
              <RostroScreen screen={shown} clock={state.clock} />
            </motion.div>
          </AnimatePresence>
          {shown === 'replay' ? <ReplayBadge line="text and images hidden" /> : null}
        </div>
      </div>
      {/* the buttons the cursor presses: a visitor can press them too */}
      {shown === 'signup' ? <Hit api={api} to={idx('r2')} label="Continue with Google" style={hitAt(R_GOOGLE, 204, 34)} /> : null}
      {shown === 'paywall' ? <Hit api={api} to={idx('r4')} label="Start 3-day free trial" style={hitAt(R_TRIAL, 204, 34)} /> : null}
      {shown === 'setup' ? <Hit api={api} to={idx('r5')} label="Generate script" style={hitAt(R_GENERATE, 204, 34)} /> : null}
    </motion.div>
  )
}

/** A hit area centred on a canvas point, placed inside the phone's box. */
function hitAt(p: XY, w: number, h: number): CSSProperties {
  return { left: p.x - w / 2 - PHONE.x, top: p.y - h / 2 - DEV_Y, width: w, height: h }
}

function ReplayBadge({ line: text }: { line: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      style={{ position: 'absolute', left: 20, right: 20, top: 112, height: 46, borderRadius: 999, boxShadow: '0 10px 30px rgba(0,0,0,.5)', background: 'rgba(255,255,255,.95)', color: '#0B0B0B', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 600, fontSize: 15, fontFamily: geist.style.fontFamily, zIndex: 3 }}
    >
      <Glyph name="eye" size={18} color="#0B0B0B" />
      Session replay · {text}
    </motion.div>
  )
}

/* ---------------- Teloa browser ---------------- */

const TL = { bg: '#0E0E0E', panel: '#141414', panel2: '#1F1F1F', border: '#373737', border2: '#262626', text: '#F5F3F0', text75: 'rgba(245,243,240,.75)', text50: 'rgba(245,243,240,.5)' }
const TELOA_GRADIENT = 'linear-gradient(120.79deg, #ffffff 23.78%, #a4a3a1 62.06%)'
const headline: CSSProperties = { fontFamily: serif.style.fontFamily, fontWeight: 400, background: TELOA_GRADIENT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }
const primary = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h, background: TELOA_GRADIENT, color: '#0E0E0E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 13 })
const HATCH = `repeating-linear-gradient(135deg, ${TL.border} 0 1px, transparent 1px 7px)`

function TTag({ label, color }: { label: string; color: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 8px', fontSize: 11, color: tint(color, 85), background: tint(color, 6), boxShadow: `inset 0 0 0 1px ${tint(color, 14)}` }}>
      <span style={{ width: 6, height: 6, background: color }} />
      {label}
    </span>
  )
}

function Logo({ x, y, h = 16 }: { x: number; y: number; h?: number }) {
  const mask = useContext(MaskCtx)
  if (mask !== 'none') return <div style={{ position: 'absolute', left: x, top: y, height: h, width: (h * 282) / 72, background: '#3A3A3A' }} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/demos/teloa/teloa-logo-white.svg" alt="Teloa" style={{ position: 'absolute', left: x, top: y, height: h, width: (h * 282) / 72 }} />
}

function TSite() {
  const cards = ['For Startups', 'Growing companies', 'Scaled companies', 'Product teams']
  return (
    <>
      <Logo x={20} y={20} />
      <span style={{ position: 'absolute', right: 20, top: 20, fontSize: 12, color: TL.text75 }}>Sign in</span>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 56, height: 22, background: HATCH, boxShadow: `inset 0 1px 0 ${TL.border}, inset 0 -1px 0 ${TL.border}` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 116, textAlign: 'center', fontSize: 44, lineHeight: '48px', ...headline }}>Who it&rsquo;s for</div>
      <div style={{ position: 'absolute', left: 50, right: 50, top: 186, textAlign: 'center', fontSize: 14, lineHeight: '21px', color: 'rgba(245,243,240,.7)' }}>
        Quality, clarity and speed, without the overhead. If that&rsquo;s what you need, this is for you.
      </div>
      <div style={primary(160, 306, 160, 44)}>Book a call</div>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 386, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {cards.map((c, i) => (
          <div key={c} style={{ height: 118, boxShadow: `inset 0 0 0 1px ${TL.border}`, padding: 14, fontSize: 13, color: TL.text, background: `radial-gradient(120px circle at 100% 100%, rgba(${['74 222 128', '96 165 250', '237 117 255', '255 201 51'][i]} / .09), transparent 120px)` }}>
            {c}
          </div>
        ))}
      </div>
    </>
  )
}

function TCal() {
  const days = Array.from({ length: 35 }, (_, i) => i - 4)
  return (
    <>
      <TSite />
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.62)' }} />
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        style={{ position: 'absolute', left: 36, top: 96, width: 408, height: 450, background: '#101010', borderRadius: 8, boxShadow: 'inset 0 0 0 1px #2A2A2A', padding: 22, fontFamily: geist.style.fontFamily }}
      >
        <div style={{ fontSize: 12, color: TL.text50 }}>Teloa</div>
        <div style={{ fontSize: 17, fontWeight: 600, marginTop: 4 }}>Intro call</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, fontSize: 14, fontWeight: 600 }}>
          <span>January 2027</span>
          <span style={{ color: TL.text50 }}>‹ ›</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5, marginTop: 14, fontSize: 11, textAlign: 'center', color: TL.text50 }}>
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => (
            <span key={d}>{d}</span>
          ))}
          {days.map((d) => {
            const open = d > 3 && d < 29 && d % 7 !== 2 && d % 7 !== 3
            return (
              <span key={d} style={{ height: 40, display: 'grid', placeItems: 'center', borderRadius: 6, fontSize: 13, background: open ? '#232323' : 'transparent', color: d < 1 ? 'transparent' : open ? TL.text : TL.text50 }}>
                {d}
              </span>
            )
          })}
        </div>
      </motion.div>
    </>
  )
}

function TRegister() {
  return (
    <>
      <Logo x={24} y={24} />
      <div style={{ position: 'absolute', left: 24, top: 64, display: 'flex', gap: 6 }}>
        {[1, 2, 3].map((n) => (
          <span key={n} style={{ width: 44, height: 4, background: TL.text }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 24, top: 92, fontSize: 34, lineHeight: '40px', ...headline }}>Set up your workspace</div>
      <div style={{ position: 'absolute', left: 24, top: 142, fontSize: 12.5, color: TL.text75 }}>Tell us a little about how you&rsquo;ll use Teloa.</div>
      <div style={{ position: 'absolute', left: 24, top: 192, fontSize: 12.5 }}>I&rsquo;m setting up</div>
      <div style={{ position: 'absolute', left: 24, width: 210, top: 216, height: 44, display: 'grid', placeItems: 'center', fontSize: 12.5, boxShadow: `inset 0 0 0 1px ${TL.border}` }}>as an individual</div>
      <div style={{ position: 'absolute', left: 246, width: 210, top: 216, height: 44, display: 'grid', placeItems: 'center', fontSize: 12.5, background: TELOA_GRADIENT, color: '#181818' }}>for a company</div>
      {(
        [
          ['Company name', 'Kally Workspace', 290],
          ['Company size', '6-10 employees', 376],
        ] as const
      ).map(([label, value, top]) => (
        <div key={label} style={{ position: 'absolute', left: 24, width: 432, top }}>
          <div style={{ fontSize: 12.5 }}>{label}</div>
          <div style={{ marginTop: 8, height: 44, boxShadow: `inset 0 0 0 1px ${TL.border}`, display: 'flex', alignItems: 'center', padding: '0 14px', fontSize: 13 }}>
            {value}
            {label === 'Company size' ? (
              <span style={{ marginLeft: 'auto' }}>
                <Glyph name="chev" size={16} color={TL.text50} />
              </span>
            ) : null}
          </div>
        </div>
      ))}
      <div style={primary(24, 520, 432, 46)}>Continue</div>
    </>
  )
}

/** The client dashboard, dimmed behind a window. */
function TBehind({ title, tag }: { title: string; tag?: ReactNode }) {
  return (
    <>
      <Logo x={20} y={18} h={14} />
      <div style={{ position: 'absolute', left: 20, right: 20, top: 46, height: 1, background: TL.border2 }} />
      <div style={{ position: 'absolute', left: 20, top: 64, fontSize: 26, lineHeight: '30px', ...headline }}>
        <Tx>{title}</Tx>
      </div>
      {tag ? <div style={{ position: 'absolute', left: 20, top: 104 }}>{tag}</div> : null}
      {[0, 1, 2, 3].map((i) => (
        <div key={i} style={{ position: 'absolute', left: 20, right: 20, top: 150 + i * 58, height: 48, background: TL.panel, boxShadow: `inset 0 0 0 1px ${TL.border2}` }} />
      ))}
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)' }} />
    </>
  )
}

function TRequest() {
  const field = (label: string, value: string, top: number, icon?: string, hint?: string) => (
    <div style={{ position: 'absolute', left: 18, right: 18, top }}>
      <div style={{ fontSize: 11.5, color: TL.text75 }}>
        <Tx keep>{label}</Tx>
      </div>
      {hint ? (
        <div style={{ fontSize: 10.5, color: TL.text50, marginTop: 4 }}>
          <Tx>{hint}</Tx>
        </div>
      ) : null}
      <div style={{ marginTop: 8, height: 40, boxShadow: `inset 0 0 0 1px ${TL.border}`, display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 13 }}>
        <Tx>{value}</Tx>
        {icon ? (
          <span style={{ marginLeft: 'auto' }}>
            <Glyph name={icon} size={15} color={TL.text50} />
          </span>
        ) : null}
      </div>
    </div>
  )
  return (
    <>
      <TBehind title="Good day, let’s get it!" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} style={{ position: 'absolute', left: 20, top: 110, width: 440, height: 440, background: TL.panel, boxShadow: `inset 0 0 0 1px ${TL.border}` }}>
        <div style={{ height: 52, display: 'flex', alignItems: 'center', padding: '0 18px', boxShadow: `inset 0 -1px 0 ${TL.border2}`, fontSize: 14 }}>
          <Tx>Create a new request</Tx>
          <span style={{ marginLeft: 'auto', fontSize: 11, color: TL.text50 }}>
            <Tx>Submit when ready</Tx>
          </span>
        </div>
        {field('Request title *', 'Spring launch page', 68)}
        {field('Activity type *', 'Landing Page Design', 146, 'chev')}
        {field('Proposed timeline', 'Jan 12, 2027', 224, 'cal', 'Your preferred delivery date. We’ll confirm it or suggest another.')}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 350, height: 14, background: HATCH, boxShadow: `inset 0 1px 0 ${TL.border2}, inset 0 -1px 0 ${TL.border2}` }} />
        <div style={{ ...primary(318, 392, 104, 36), fontSize: 12.5 }}>
          <Tx>Proceed</Tx>
        </div>
      </motion.div>
    </>
  )
}

function TSubmitted() {
  return (
    <>
      <TBehind title="Good day, let’s get it!" />
      <div style={{ position: 'absolute', left: 20, top: 110, width: 440, height: 440, background: TL.panel, boxShadow: `inset 0 0 0 1px ${TL.border}` }}>
        <div style={{ height: 52, display: 'flex', alignItems: 'center', padding: '0 18px', boxShadow: `inset 0 -1px 0 ${TL.border2}`, fontSize: 14 }}>Create a new request</div>
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} style={{ position: 'absolute', left: 190, top: 104, width: 60, height: 60, background: TELOA_GRADIENT, display: 'grid', placeItems: 'center' }}>
          <Glyph name="check" size={30} color="#0E0E0E" />
        </motion.div>
        <div style={{ position: 'absolute', left: 30, right: 30, top: 200, textAlign: 'center', fontSize: 17 }}>Request submitted successfully</div>
        <div style={{ position: 'absolute', left: 44, right: 44, top: 236, textAlign: 'center', fontSize: 12, lineHeight: '19px', color: 'rgba(245,243,239,.7)' }}>
          We&rsquo;re reviewing it now. We&rsquo;ll message you here with any questions, and the status changes as the work moves along.
        </div>
      </div>
    </>
  )
}

function TQuote({ screen }: { screen: 'quote' | 'awaiting' | 'paid' }) {
  const tag =
    screen === 'quote' ? <TTag label="Quote sent" color="#60A5FA" /> : screen === 'awaiting' ? <TTag label="Awaiting payment" color="#FFE293" /> : <TTag label="In progress" color="#FF8A3D" />
  return (
    <>
      <Logo x={20} y={18} h={14} />
      <div style={{ position: 'absolute', left: 20, right: 20, top: 46, height: 1, background: TL.border2 }} />
      <div style={{ position: 'absolute', left: 20, top: 58, fontSize: 11, color: TL.text50 }}>Custom requests</div>
      <div style={{ position: 'absolute', left: 20, top: 78, fontSize: 26, lineHeight: '30px', ...headline }}>AI audio visualizer app</div>
      <div style={{ position: 'absolute', left: 20, top: 118 }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={screen} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            {tag}
          </motion.div>
        </AnimatePresence>
      </div>
      {screen === 'paid' ? (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} style={{ position: 'absolute', left: 20, right: 20, top: 156, padding: '12px 16px', background: '#0F1712', boxShadow: `inset 0 -1px 0 ${TL.border2}` }}>
          <div style={{ fontSize: 13, color: '#4ADE80' }}>Payment received</div>
          <div style={{ fontSize: 11.5, lineHeight: '17px', color: TL.text75, marginTop: 4 }}>Thank you. $29,000 is paid and your project has started.</div>
        </motion.div>
      ) : null}
      <div style={{ position: 'absolute', left: 20, right: 20, top: screen === 'paid' ? 238 : 156, height: 196, background: TL.panel, boxShadow: `inset 0 0 0 1px ${TL.border2}`, padding: 16 }}>
        <div style={{ fontSize: 12, color: TL.text75 }}>{screen === 'quote' ? 'Quote' : 'Invoice'}</div>
        <div style={{ fontSize: 30, marginTop: 10, ...headline }}>$29,000</div>
        <div style={{ fontSize: 11, color: TL.text50, marginTop: 4 }}>{screen === 'quote' ? 'Valid for 14 days' : 'Quote & project plan'}</div>
        {screen === 'paid' ? null : (
          <div style={{ position: 'absolute', left: 16, bottom: 16, display: 'flex', gap: 8 }}>
            <span style={{ ...primary(0, 0, 130, 34), position: 'relative', fontSize: 12 }}>{screen === 'quote' ? 'Accept quote' : 'Pay invoice'}</span>
            <span style={{ height: 34, width: 130, display: 'grid', placeItems: 'center', fontSize: 12, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.15)' }}>{screen === 'quote' ? 'Request changes' : 'View invoice'}</span>
          </div>
        )}
      </div>
      {screen === 'awaiting' ? (
        <div style={{ position: 'absolute', left: 20, right: 20, top: 364, fontSize: 10.5, lineHeight: '16px', color: TL.text50 }}>Payments are processed securely by Stripe. A receipt is emailed automatically.</div>
      ) : null}
      {screen === 'quote' ? (
        <>
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)' }} />
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} style={{ position: 'absolute', left: 60, top: 196, width: 360, height: 260, background: TL.panel, boxShadow: `inset 0 0 0 1px ${TL.border}` }}>
            <div style={{ position: 'absolute', left: 160, top: 22, width: 40, height: 40, background: TELOA_GRADIENT, display: 'grid', placeItems: 'center' }}>
              <Glyph name="check" size={20} color="#0E0E0E" />
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 76, textAlign: 'center', fontSize: 15 }}>Accept this quote?</div>
            <div style={{ position: 'absolute', left: 24, right: 24, top: 104, textAlign: 'center', fontSize: 11.5, lineHeight: '18px', color: TL.text75 }}>
              <span style={{ color: TL.text }}>$29,000</span> for &ldquo;AI audio visualizer app&rdquo;. You&rsquo;ll get an invoice to pay within 14 days, and work starts once it&rsquo;s paid.
            </div>
            <span style={{ position: 'absolute', left: 20, top: 200, width: 156, height: 40, display: 'grid', placeItems: 'center', fontSize: 12.5, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.15)' }}>Not yet</span>
            <span style={{ ...primary(184, 200, 156, 40), fontSize: 12.5 }}>Accept quote</span>
          </motion.div>
        </>
      ) : null}
    </>
  )
}

function TPay() {
  return (
    <>
      <div style={{ position: 'absolute', left: 24, top: 22, fontSize: 11.5, color: TL.text50 }}>← Back to project</div>
      <div style={{ position: 'absolute', left: 24, top: 50, fontSize: 30, lineHeight: '34px', ...headline }}>Pay your invoice</div>
      <div style={{ position: 'absolute', left: 24, top: 92, fontSize: 11.5, color: TL.text75 }}>Work starts as soon as your payment goes through.</div>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 128, boxShadow: `inset 0 0 0 1px ${TL.border2}`, background: TL.panel, padding: '12px 14px', fontSize: 11.5, display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: TL.text75 }}>
          <span>Project</span>
          <span style={{ color: TL.text }}>AI audio visualizer app</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', color: TL.text75 }}>
          <span>Total due</span>
          <span style={{ fontSize: 22, ...headline }}>$29,000</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 254, fontFamily: geist.style.fontFamily, display: 'grid', gap: 12 }}>
        <div>
          <div style={{ fontSize: 12, color: TL.text75 }}>Card number</div>
          <div style={{ marginTop: 6, height: 42, background: TL.panel2, boxShadow: `inset 0 0 0 1px ${TL.border}`, display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 14, letterSpacing: 0.5 }}>
            4242 4242 4242 4242
            <span style={{ marginLeft: 'auto', fontSize: 10, fontWeight: 700, color: '#1a1f71', background: '#fff', padding: '2px 5px' }}>VISA</span>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {[
            ['Expiration date', '12 / 29'],
            ['Security code', '123'],
          ].map(([l, v]) => (
            <div key={l}>
              <div style={{ fontSize: 12, color: TL.text75 }}>{l}</div>
              <div style={{ marginTop: 6, height: 42, background: TL.panel2, boxShadow: `inset 0 0 0 1px ${TL.border}`, display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 14 }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ ...primary(40, 560, 400, 44) }}>Pay $29,000</div>
      <div style={{ position: 'absolute', left: 40, right: 40, top: 620, textAlign: 'center', fontSize: 10.5, color: TL.text50 }}>Payments are processed securely by Stripe.</div>
    </>
  )
}

function TeloaScreen({ screen }: { screen: string }) {
  const body =
    screen === 'site' ? (
      <TSite />
    ) : screen === 'cal' ? (
      <TCal />
    ) : screen === 'register' ? (
      <TRegister />
    ) : screen === 'request' || screen === 'replay' ? (
      <TRequest />
    ) : screen === 'submitted' ? (
      <TSubmitted />
    ) : screen === 'pay' ? (
      <TPay />
    ) : (
      <TQuote screen={screen as 'quote' | 'awaiting' | 'paid'} />
    )
  return (
    <MaskCtx.Provider value={screen === 'replay' ? 'stars' : 'none'}>
      <div style={{ position: 'absolute', inset: 0, background: TL.bg, color: TL.text, fontFamily: mono }}>{body}</div>
    </MaskCtx.Provider>
  )
}

const TELOA_URL: Record<string, string> = {
  site: 'teloa.xyz',
  cal: 'teloa.xyz',
  register: 'app.teloa.xyz/auth/register',
  request: 'app.teloa.xyz/dashboard',
  replay: 'app.teloa.xyz/dashboard',
  submitted: 'app.teloa.xyz/dashboard',
  quote: 'app.teloa.xyz/custom-requests',
  awaiting: 'app.teloa.xyz/custom-requests',
  pay: 'app.teloa.xyz/custom-requests/41/pay',
  paid: 'app.teloa.xyz/custom-requests',
}

function TeloaDevice({ state, api, idx }: { state: State; api: DemoApi; idx: (id: string) => number }) {
  const reduce = useReducedMotion()
  const late = usePhase(state.id, state.then, state.thenAt)
  const shown = late ?? state.screen
  const t = reduce ? { duration: 0 } : { duration: 0.42, ease: EASE }
  const hit = (p: XY, w: number, h: number): CSSProperties => ({ left: p.x - LEFT_X - w / 2, top: p.y - DEV_Y - h / 2, width: w, height: h })
  return (
    <motion.div
      style={{ position: 'absolute', left: LEFT_X, top: DEV_Y, width: LEFT_W, height: DEV_H, borderRadius: 10, overflow: 'hidden', background: 'var(--color-card)', boxShadow: `0 0 0 1px ${line}, 0 24px 50px -28px rgba(0,0,0,.45)` }}
      animate={{ opacity: state.asleep ? 0.5 : 1 }}
      transition={t}
    >
      <div style={{ height: BROWSER.bar, display: 'flex', alignItems: 'center', gap: 5, padding: '0 10px' }}>
        {[0, 1, 2].map((i) => (
          <i key={i} style={{ width: 7, height: 7, borderRadius: 9, background: 'var(--color-faint)' }} />
        ))}
        <span style={{ margin: '0 auto', transform: 'translateX(-14px)', padding: '2px 10px', borderRadius: 5, fontSize: 10, color: muted, background: 'var(--color-surface)', fontFamily: geist.style.fontFamily, maxWidth: 230, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {TELOA_URL[shown] ?? 'app.teloa.xyz'}
        </span>
      </div>
      <div style={{ position: 'absolute', left: 0, top: BROWSER.bar, width: LEFT_W, height: DEV_H - BROWSER.bar, overflow: 'hidden', background: TL.bg }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 480, height: 668, transform: `scale(${BROWSER.scale})`, transformOrigin: '0 0' }}>
          <AnimatePresence initial={false}>
            <motion.div key={shown} style={{ position: 'absolute', inset: 0 }} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={t}>
              <TeloaScreen screen={shown} />
            </motion.div>
          </AnimatePresence>
          {shown === 'replay' ? <TeloaReplayBadge /> : null}
        </div>
      </div>
      {shown === 'site' ? <Hit api={api} to={idx('t2')} label="Book a call" style={hit(T_BOOK, 116, 32)} /> : null}
      {shown === 'register' ? <Hit api={api} to={idx('t3')} label="Continue" style={hit(T_CONTINUE, 306, 32)} /> : null}
      {shown === 'request' ? <Hit api={api} to={idx('t5')} label="Proceed" style={hit(T_PROCEED, 74, 26)} /> : null}
      {shown === 'quote' ? <Hit api={api} to={idx('t6')} label="Accept quote" style={hit(T_ACCEPT, 110, 28)} /> : null}
      {shown === 'pay' ? <Hit api={api} to={idx('t7')} label="Pay $29,000" style={hit(T_PAY, 284, 32)} /> : null}
    </motion.div>
  )
}

function TeloaReplayBadge() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      style={{ position: 'absolute', left: 60, right: 60, top: 40, height: 40, background: TELOA_GRADIENT, color: '#0E0E0E', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 12.5, fontWeight: 600, fontFamily: mono, zIndex: 3 }}
    >
      <Glyph name="eye" size={16} color="#0E0E0E" />
      Session replay · after Accept only
    </motion.div>
  )
}

/* ---------------- PostHog ---------------- */

function EventRow({ ev, accent, fresh, expanded }: { ev: Ev; accent: string; fresh: boolean; expanded: boolean }) {
  const badge =
    ev.route === 'slack' ? { text: '→ Slack', bg: accent, color: '#0B0B0B' } : ev.route === 'error' ? { text: 'issue', bg: tint(RED, 85), color: '#fff' } : { text: 'counted', bg: 'var(--color-surface-hover)', color: muted }
  return (
    <div
      style={{
        position: 'relative',
        height: expanded ? ROW_H + 22 : ROW_H,
        transition: 'height .4s cubic-bezier(.22,1,.36,1), box-shadow .6s',
        borderRadius: 10,
        background: 'var(--color-surface)',
        boxShadow: fresh ? `inset 0 0 0 1.5px ${ev.route === 'error' ? tint(RED, 70) : tint(accent, 80)}` : `inset 0 0 0 1px ${line}`,
        padding: '6px 12px 0 26px',
        overflow: 'hidden',
      }}
    >
      <span style={{ position: 'absolute', left: 11, top: 13, width: 7, height: 7, borderRadius: 9, background: ev.route === 'error' ? RED : ev.route === 'slack' ? accent : 'var(--color-faint)' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontFamily: mono, fontSize: 12.5, fontWeight: 600, color: ink }}>{ev.name}</span>
        <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 10.5, color: muted }}>{ev.time}</span>
        <span style={{ fontSize: 10.5, fontWeight: 600, padding: '1px 7px', borderRadius: 999, background: badge.bg, color: badge.color }}>{badge.text}</span>
      </div>
      <div style={{ marginTop: 3, fontFamily: mono, fontSize: 10.5, color: muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {ev.props} <span style={{ opacity: 0.7 }}>· {ev.meta}</span>
      </div>
      {ev.detail ? <div style={{ marginTop: 5, fontFamily: mono, fontSize: 10.5, color: ink, opacity: expanded ? 1 : 0, transition: 'opacity .4s .15s' }}>{ev.detail} · no name, no email</div> : null}
    </div>
  )
}

function OpsCard({ card, title, meta, lit, accent, children, api, to }: { card: Card; title: string; meta: string; lit: { at: number } | null; accent: string; children: ReactNode; api: DemoApi; to: number }) {
  const reduce = useReducedMotion()
  const color = card === 'errors' || card === 'hourly' ? RED : accent
  return (
    <Hit api={api} to={to} label={title} style={{ left: 14, right: 14, top: CARD_TOP[card], height: CARD_HEIGHT[card] }}>
      <motion.div
        initial={false}
        animate={{ boxShadow: lit ? `inset 0 0 0 1.5px ${color}, 0 0 0 4px ${tint(color, 14)}` : `inset 0 0 0 1px ${line}`, backgroundColor: lit ? tint(color, 7) : 'rgba(0,0,0,0)' }}
        transition={{ delay: reduce ? 0 : (lit?.at ?? 0), duration: 0.35 }}
        style={{ position: 'absolute', inset: 0, borderRadius: 12, padding: '9px 12px' }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: ink }}>{title}</span>
          <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 10.5, color: muted }}>{meta}</span>
        </div>
        <div style={{ marginTop: 7 }}>{children}</div>
      </motion.div>
    </Hit>
  )
}

function PostHog({ data, state, api, idx }: { data: Data; state: State; api: DemoApi; idx: (id: string) => number }) {
  const reduce = useReducedMotion()
  const litFor = (c: Card) => {
    if (state.all) return { at: ['moments', 'errors', 'hourly', 'daily'].indexOf(c) * 0.25 }
    return state.lit.find((l) => l.card === c) ?? null
  }
  const shownEvents = state.events.slice(0, 5)
  const chipOn = (n: string) => state.chip?.name === n
  const hourCells = state.hour === 'quiet' ? data.quietHours : data.hours
  const bars = [5, 8, 6, 10, 9, 12, 6 + state.events.length * 3]
  return (
    <div style={{ position: 'absolute', left: MID_X, top: COL_TOP, width: MID_W, height: COL_H, borderRadius: 18, background: 'var(--color-card)', boxShadow: `inset 0 0 0 1px ${line}` }}>
      <div style={{ height: 50, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', boxShadow: `inset 0 -1px 0 ${line}` }}>
        <span style={{ fontWeight: 600, fontSize: 15, color: ink }}>PostHog</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: 'var(--color-surface)', fontSize: 12, color: ink }}>
          <span style={{ width: 7, height: 7, borderRadius: 9, background: data.accent }} />
          {data.name} project
        </span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: muted }}>Free plan</span>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 58, display: 'flex', fontSize: 11, color: muted }}>
        <span style={{ fontWeight: 600, color: ink }}>Events</span>
        <span style={{ marginLeft: 'auto' }}>everything is counted</span>
      </div>
      <div style={{ position: 'absolute', left: 14, right: 14, top: STREAM_TOP, height: 4 * ROW_H + 3 * 6, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <AnimatePresence initial={false}>
          {shownEvents.map((id) => {
            const delay = reduce ? 0 : (state.enter[id] ?? 0)
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, height: 0, marginBottom: -6 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 0 }}
                exit={{ opacity: 0, height: 0, marginBottom: -6 }}
                transition={{ delay, duration: 0.4, ease: EASE }}
                style={{ flex: 'none' }}
              >
                <EventRow ev={data.events[id]} accent={data.accent} fresh={state.enter[id] !== undefined} expanded={state.expand === id} />
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 284, display: 'flex', fontSize: 11, color: muted }}>
        <span style={{ fontWeight: 600, color: ink }}>Posts to #{data.channel}</span>
        <span style={{ marginLeft: 'auto' }}>no names, emails or typed text</span>
      </div>

      <OpsCard card="moments" title="Instant messages" meta={`at once · ${data.momentCount} events`} lit={litFor('moments')} accent={data.accent} api={api} to={idx(data === ROSTRO ? 'r2' : 't2')}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {data.chips.map((c) => (
            <motion.span
              key={c}
              initial={false}
              animate={{ backgroundColor: chipOn(c) ? data.accent : 'var(--color-surface)', color: chipOn(c) ? '#0B0B0B' : muted, scale: chipOn(c) ? [1, 1.12, 1] : 1 }}
              transition={{ delay: reduce ? 0 : (state.chip?.at ?? 0), duration: 0.4 }}
              style={{ fontFamily: mono, fontSize: 10, lineHeight: '18px', padding: '0 5px', borderRadius: 5 }}
            >
              {c}
            </motion.span>
          ))}
          <span style={{ fontFamily: mono, fontSize: 10, lineHeight: '18px', padding: '0 5px', color: muted }}>+{data.momentCount - data.chips.length} more</span>
        </div>
      </OpsCard>

      <OpsCard card="errors" title="Error alerts" meta="at once" lit={litFor('errors')} accent={data.accent} api={api} to={idx(data === ROSTRO ? 'r7' : 't8')}>
        <div style={{ display: 'flex', gap: 6 }}>
          {['New kind of error', 'Came back', 'Spiking'].map((k, i) => {
            const on = i === 0 && state.errorKind !== null
            return (
              <motion.span
                key={k}
                initial={false}
                animate={{ backgroundColor: on ? RED : 'var(--color-surface)', color: on ? '#fff' : muted }}
                transition={{ delay: reduce ? 0 : (state.errorKind ?? 0), duration: 0.35 }}
                style={{ fontSize: 10.5, fontWeight: 600, lineHeight: '20px', padding: '0 9px', borderRadius: 999 }}
              >
                {k}
              </motion.span>
            )
          })}
        </div>
      </OpsCard>

      <OpsCard card="hourly" title="Hourly error count" meta="only hours with errors" lit={litFor('hourly')} accent={data.accent} api={api} to={idx(data === ROSTRO ? 'r8' : 't9')}>
        <div style={{ display: 'flex', gap: 6 }}>
          {hourCells.map((h, i) => {
            const hot = i === 2 && (state.hour === 'counting' || state.hour === 'sent')
            const sent = hot && state.hour === 'sent'
            return (
              <span key={h} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, height: 20, padding: '0 8px', borderRadius: 6, fontFamily: mono, fontSize: 10.5, background: sent ? tint(RED, 85) : 'var(--color-surface)', color: sent ? '#fff' : muted, transition: 'background .4s, color .4s' }}>
                {h}
                <span style={{ marginLeft: 'auto', fontWeight: 600, color: sent ? '#fff' : hot ? ink : muted }}>{hot ? '1' : '0'}</span>
                <span style={{ fontSize: 9.5, opacity: 0.85 }}>{sent ? 'posted' : hot ? 'counting' : 'no post'}</span>
              </span>
            )
          })}
        </div>
      </OpsCard>

      <OpsCard card="daily" title="Daily report" meta="09:00 Lagos · 08:00 UTC" lit={litFor('daily')} accent={data.accent} api={api} to={idx(data === ROSTRO ? 'r10' : 't11')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: ink }}>
          {data.dashboard}
          <span style={{ color: muted }}>· {data.charts} charts</span>
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'flex-end', gap: 3, height: 18 }}>
            {bars.map((b, i) => (
              <motion.span
                key={i}
                initial={false}
                animate={{ height: Math.min(18, b) }}
                transition={{ delay: reduce || i < 6 ? 0 : 1, type: 'spring', stiffness: 300, damping: 16 }}
                style={{ width: 5, borderRadius: 2, background: i === 6 ? data.accent : 'var(--color-faint)' }}
              />
            ))}
          </span>
        </div>
      </OpsCard>
    </div>
  )
}

/* ---------------- Slack-like channel ---------------- */

function MessageBody({ msg, accent }: { msg: Msg; accent: string }) {
  const link = <div style={{ marginTop: 3, fontSize: 12, color: 'var(--color-blue)' }}>{msg.kind === 'daily' ? 'Open dashboard' : 'Open in PostHog'}</div>
  if (msg.kind === 'moment')
    return (
      <>
        <div style={{ fontSize: 13, fontWeight: 600, color: ink }}>{msg.text}</div>
        {link}
      </>
    )
  if (msg.kind === 'daily')
    return (
      <>
        <div style={{ fontSize: 13, fontWeight: 600, color: ink }}>{msg.text}</div>
        <div style={{ fontSize: 12, color: muted }}>{msg.sub?.[0]}</div>
        <div style={{ marginTop: 6, width: 220, padding: 6, borderRadius: 8, background: 'var(--color-surface)', boxShadow: `inset 0 0 0 1px ${line}`, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} style={{ height: 30, borderRadius: 4, background: 'var(--color-card)', display: 'flex', alignItems: 'flex-end', gap: 2, padding: '0 4px 4px' }}>
              {[0, 1, 2, 3, 4].map((j) => (
                <span key={j} style={{ flex: 1, height: 4 + ((i * 7 + j * 5) % 16), borderRadius: 1, background: j === 4 ? accent : 'var(--color-faint)' }} />
              ))}
            </div>
          ))}
        </div>
        {link}
      </>
    )
  return (
    <div style={{ marginTop: 2, paddingLeft: 9, boxShadow: `inset 3px 0 0 ${RED}` }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: ink }}>{msg.text}</div>
      {msg.sub?.map((s, i) => (
        <div key={s} style={{ fontFamily: mono, fontSize: 11, color: i === 0 ? ink : muted, marginTop: 2 }}>
          {s}
        </div>
      ))}
      {link}
    </div>
  )
}

function Slack({ data, state, api, idx }: { data: Data; state: State; api: DemoApi; idx: (id: string) => number }) {
  const reduce = useReducedMotion()
  const stepOf: Record<string, string> = data === ROSTRO
    ? { signup: 'r2', pro: 'r4', exportFail: 'r6', crash: 'r7', hourly: 'r8', daily: 'r10' }
    : { book: 't2', signup: 't3', request: 't5', quote: 't6', paid: 't7', crash: 't8', hourly: 't9', daily: 't11' }
  return (
    <div style={{ position: 'absolute', left: RIGHT_X, top: COL_TOP, width: RIGHT_W, height: COL_H, borderRadius: 18, background: 'var(--color-card)', boxShadow: `inset 0 0 0 1px ${line}`, overflow: 'hidden' }}>
      <div style={{ height: 54, padding: '9px 16px 0', boxShadow: `inset 0 -1px 0 ${line}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 15, color: ink }}>
          <Glyph name="lock" size={13} color={ink} />
          {data.channel}
        </div>
        <div style={{ fontSize: 11, color: muted, marginTop: 2 }}>Private channel · PostHog is a member</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 54, height: 494, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', paddingBottom: 6, maskImage: 'linear-gradient(transparent, #000 60px)', WebkitMaskImage: 'linear-gradient(transparent, #000 60px)' }}>
        <div style={{ flex: 'none', padding: '0 16px 10px', fontSize: 12, color: muted }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: ink }}>#{data.channel}</div>
          Only PostHog posts here.
        </div>
        <AnimatePresence initial={false}>
          {state.messages.map((id) => {
            const msg = data.messages[id]
            const delay = reduce ? 0 : (state.enter[id] ?? 0)
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ delay, duration: 0.45, ease: EASE }}
                style={{ flex: 'none', overflow: 'hidden' }}
              >
                {msg.kind === 'daily' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px 2px', fontSize: 10.5, color: muted }}>
                    <span style={{ flex: 1, height: 1, background: line }} />
                    Next day
                    <span style={{ flex: 1, height: 1, background: line }} />
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => api.go(idx(stepOf[id]))}
                  aria-label={msg.text}
                  style={{ display: 'flex', gap: 10, width: '100%', padding: '7px 16px', border: 0, margin: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', background: state.enter[id] !== undefined ? tint(data.accent, 6) : 'transparent', transition: 'background 1.2s' }}
                >
                  <span style={{ width: 32, height: 32, flex: 'none', borderRadius: 8, background: 'var(--color-surface-hover)', display: 'grid', placeItems: 'center' }}>
                    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                      <rect x="2" y="9" width="3" height="5" rx="1" fill="var(--color-muted)" />
                      <rect x="6.5" y="5" width="3" height="9" rx="1" fill="var(--color-muted)" />
                      <rect x="11" y="2" width="3" height="12" rx="1" fill={data.accent} />
                    </svg>
                  </span>
                  <span style={{ display: 'block', minWidth: 0, flex: 1 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: ink }}>PostHog</span>
                      <span style={{ fontSize: 9, fontWeight: 700, padding: '0 4px', borderRadius: 3, background: 'var(--color-surface-hover)', color: muted }}>APP</span>
                      <span style={{ fontSize: 11, color: muted }}>{msg.time}</span>
                    </span>
                    <MessageBody msg={msg} accent={data.accent} />
                  </span>
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
      <div style={{ position: 'absolute', left: 14, right: 14, top: 556, height: 36, borderRadius: 9, boxShadow: `inset 0 0 0 1px ${line}`, display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 12, color: muted }}>Message {data.channel}</div>
    </div>
  )
}

/* ---------------- the scene ---------------- */

function Connectors({ data, state, deviceRight }: { data: Data; state: State; deviceRight: number }) {
  const active = new Set(state.lit.map((l) => l.card))
  const stroke = (on: boolean, c: string) => ({ stroke: on ? c : 'var(--color-faint)', strokeWidth: on ? 1.6 : 1, strokeDasharray: '3 5', fill: 'none', transition: 'stroke .4s' })
  const sending = state.packets.some((p) => p.xs[0] < MID_X)
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
      <path d={`M ${deviceRight} 320 C ${deviceRight + 30} 320, ${MID_X - 30} ${ROW_Y}, ${MID_X} ${ROW_Y}`} style={stroke(sending, data.accent)} />
      {(['moments', 'errors', 'hourly', 'daily'] as Card[]).map((c) => {
        const y = cardMid(c)
        const on = active.has(c) && (c !== 'daily' || state.messages.includes('daily'))
        return <path key={c} d={`M ${MID_X + MID_W} ${y} C ${MID_X + MID_W + 16} ${y}, ${RIGHT_X - 16} ${SLACK_IN.y}, ${RIGHT_X} ${SLACK_IN.y}`} style={stroke(on, c === 'errors' || c === 'hourly' ? RED : data.accent)} />
      })}
    </svg>
  )
}

function Packets({ state, accent }: { state: State; accent: string }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <>
      {state.packets.map((p) => {
        const color = p.error ? RED : accent
        const tr = { duration: p.dur, delay: p.delay, times: p.times, ease: 'easeInOut' as const }
        return (
          <motion.div
            key={`${state.id}-${p.key}`}
            initial={{ x: p.xs[0], y: p.ys[0], opacity: 0, scale: 0.6 }}
            animate={{ x: p.xs, y: p.ys, opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.8] }}
            transition={{ x: tr, y: tr, opacity: { duration: p.dur, delay: p.delay, times: [0, 0.08, 0.9, 1] }, scale: { duration: p.dur, delay: p.delay, times: [0, 0.08, 0.9, 1] } }}
            style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: 10, pointerEvents: 'none' }}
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
                padding: '4px 10px 4px 8px',
                borderRadius: 999,
                background: 'var(--color-solid)',
                color: 'var(--color-on-solid)',
                fontFamily: mono,
                fontSize: 11.5,
                fontWeight: 600,
                boxShadow: `0 0 0 3px ${tint(color, 30)}, 0 8px 22px -6px ${tint(color, 70)}`,
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: 9, background: color }} />
              {p.label}
            </span>
          </motion.div>
        )
      })}
    </>
  )
}

function ColumnTitle({ n, text, x }: { n: number; text: string; x: number }) {
  return (
    <div style={{ position: 'absolute', left: x, top: 26, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: muted }}>
      <span style={{ width: 20, height: 20, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--color-surface-hover)', color: ink, fontSize: 11, fontWeight: 600 }}>{n}</span>
      {text}
    </div>
  )
}

function Scene({ project, state, api }: { project: Project; state: State; api: DemoApi }) {
  const data = PROJECTS[project]
  const idx = (id: string) => Math.max(0, data.steps.findIndex((s) => s.state.id === id))
  const deviceRight = project === 'rostro' ? PHONE.x + PHONE.w : LEFT_X + LEFT_W
  return (
    <div style={{ position: 'absolute', inset: 0, width: W, height: H, fontFamily: geist.style.fontFamily, color: ink }}>
      <ColumnTitle n={1} text={data.device} x={LEFT_X} />
      <ColumnTitle n={2} text="PostHog: counts everything, forwards a few" x={MID_X} />
      <ColumnTitle n={3} text="Slack" x={RIGHT_X} />
      <div style={{ position: 'absolute', right: W - RIGHT_X - RIGHT_W, top: 24, display: 'flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: 'var(--color-card)', boxShadow: `inset 0 0 0 1px ${line}`, fontSize: 12, color: muted }}>
        {state.tomorrow ? 'Next day' : 'Lagos'}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={state.clock} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.3 }} style={{ fontFamily: mono, fontWeight: 600, color: ink }}>
            {state.clock}
          </motion.span>
        </AnimatePresence>
      </div>

      {project === 'rostro' ? <RostroDevice state={state} api={api} idx={idx} /> : <TeloaDevice state={state} api={api} idx={idx} />}

      <Hit api={api} to={idx(project === 'rostro' ? 'r9' : 't10')} label="What leaves the app" style={{ left: LEFT_X, top: 594, width: LEFT_W, height: 82 }}>
        <motion.div
          initial={false}
          animate={{ boxShadow: state.privacy ? `inset 0 0 0 1.5px ${data.accent}, 0 0 0 4px ${tint(data.accent, 14)}` : `inset 0 0 0 1px ${line}` }}
          transition={{ duration: 0.4 }}
          style={{ position: 'absolute', inset: 0, borderRadius: 14, background: 'var(--color-card)', padding: '12px 14px', display: 'grid', gap: 8, fontSize: 12.5, color: ink }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Glyph name="lock" size={14} color={muted} />
            Only labels and counts leave the app.
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Glyph name="eye" size={14} color={muted} />
            {data.replayLine}
          </span>
        </motion.div>
      </Hit>

      <PostHog data={data} state={state} api={api} idx={idx} />
      <Slack data={data} state={state} api={api} idx={idx} />
      <Connectors data={data} state={state} deviceRight={deviceRight} />
      <Packets state={state} accent={data.accent} />
    </div>
  )
}

export default function OpsAlertsDemo({ caption, project }: { caption?: string | null; project: Project }) {
  const data = PROJECTS[project]
  return (
    <DemoStage<State>
      title={data.title}
      frame="none"
      canvas={{ w: W, h: H }}
      steps={data.steps}
      render={(state, api) => <Scene project={project} state={state} api={api} />}
      caption={caption}
    />
  )
}
