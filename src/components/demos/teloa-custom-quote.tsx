'use client'

/* eslint-disable @next/next/no-img-element -- the small local Teloa logo inside the scaled demo canvas */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'

import { DemoStage, type DemoApi, type DemoStep } from './stage'
import { AppShell, Bubble, Button, Calendar, Caret, DayDivider, Heading, Icon, Modal, Num, StatusTag, TeloaRoot, Toast, stripes, useTyped, type StatusKey } from './teloa-ui'

/*
 * Teloa's custom work, quoted and paid inside the request: the client's view, the
 * admin's quote window, and the pay page with Stripe's card fields. Sample data only.
 */

// ---------- the request ----------

const TITLE = 'AI audio visualizer app'
const AMOUNT = '$29,000'
const PROPOSED = 'Dec 11, 2026'
const DELIVERY = 'Dec 18, 2026'
/** Accepted Nov 25; Stripe invoices are due 14 days later. */
const DUE = 'Due by Dec 9, 2026'
const BUDGET = '$15K - $50K'
const SERVICES = 'Custom build / development, Brand identity & design, Other'
const SUMMARY = 'Web app that turns live sound into visuals: three visual styles, export to video, two design rounds before the build.'
const PLAN_DOC = { name: 'visualizer-project-plan.pdf', size: '1.4 MB' }
/** The workspace is a company account, so staff see its name. */
const CREATOR = 'Kally'
const CARD = { number: '4242 4242 4242 4242', expiry: '12 / 30', cvc: '123' }

type Status = Extract<StatusKey, 'quote_pending' | 'quote_sent' | 'awaiting_payment' | 'in_progress'>

/** The other custom requests in the workspace (the replica's sample). */
const OTHERS = [
  { title: 'Brand refresh for Nomadyn', brief: 'New logo, colours and type', status: 'quote_sent' as StatusKey, submitted: 'Nov 21', due: 'Dec 22', worker: 'Unassigned' },
  { title: 'Product explainer video', brief: 'A 60-second launch video', status: 'completed' as StatusKey, submitted: 'Nov 12', due: 'Nov 20', worker: 'Tunde A.' },
]

// ---------- the script ----------

type View = 'client' | 'admin' | 'client-quote' | 'pay' | 'client-paid'
type Hover = 'send-quote' | 'accept' | 'pay-invoice' | 'pay'

type State = {
  /** Each visit to a screen remounts it, so a status tag only pops when it changes in front of you. */
  view: View
  status: Status
  hover?: Hover
  /** Admin: the Send quote & plan window, being typed into or filled. */
  quote?: 'typing' | 'filled'
  /** Admin: the date picker, on this month. */
  cal?: 'nov' | 'dec'
  /** Admin: Dec 18 picked. */
  date?: boolean
  /** Admin: the plan document chosen. */
  doc?: boolean
  /** Admin: Send pressed. */
  send?: boolean
  /** Client: the Accept this quote? window; busy = accepting. */
  accept?: 'ask' | 'busy'
  /** Pay page: Stripe's fields load, then the card is typed. */
  card?: 'typing' | 'filled'
  /** Pay page: Pay pressed. */
  pay?: boolean
}

/** The whole window on desktop; `x` steers the phone, which sees about 44% of the width (canvas %): 75 is the request's detail. */
const WHOLE = (x: number, y = 50) => ({ scale: 1, at: { x, y } })

const STEPS: DemoStep<State>[] = [
  {
    label: 'A custom project starts as Quote pending. The date the client asked for is only a proposal so far.',
    state: { view: 'client', status: 'quote_pending' },
    cursor: { x: 31, y: 31 },
    zoom: WHOLE(76.3),
    hold: 2400,
  },
  {
    label: 'In the admin app the same request says Quote needed, next to the date the client asked for.',
    state: { view: 'admin', status: 'quote_pending', hover: 'send-quote' },
    cursor: { x: 58.6, y: 51.3 },
    zoom: WHOLE(75.2),
    hold: 1900,
  },
  {
    label: 'The admin types the price and a short plan. The client’s budget range sits beside the amount.',
    state: { view: 'admin', status: 'quote_pending', quote: 'typing' },
    cursor: { x: 58.6, y: 51.3 },
    click: true,
    zoom: { scale: 1.5, at: { x: 50, y: 37 } }, phone: { x: 50, y: 27 },
    hold: 3200,
  },
  {
    label: 'The delivery date is the admin’s to set. The picker opens on this month, with past days greyed out.',
    state: { view: 'admin', status: 'quote_pending', quote: 'filled', cal: 'nov' },
    cursor: { x: 37, y: 52.8 },
    click: true,
    zoom: { scale: 1.5, at: { x: 45, y: 60 } }, phone: { x: 50, y: 50 },
    hold: 1300,
  },
  {
    label: 'The client’s proposed Dec 11 stays beside the field, one click to reuse. The admin turns to December.',
    state: { view: 'admin', status: 'quote_pending', quote: 'filled', cal: 'dec' },
    cursor: { x: 47.9, y: 57.9 },
    click: true,
    zoom: { scale: 1.5, at: { x: 45, y: 60 } }, phone: { x: 50, y: 50 },
    hold: 900,
  },
  {
    label: 'Dec 18 replaces the client’s Dec 11. From here on, the request follows the admin’s latest quote.',
    state: { view: 'admin', status: 'quote_pending', quote: 'filled', date: true },
    cursor: { x: 44.6, y: 71.6 },
    click: true,
    zoom: { scale: 1.7, at: { x: 47.5, y: 56 } },
    hold: 1600,
  },
  {
    label: 'A plan document is required, as a file or a link. It is added to the request’s Files.',
    state: { view: 'admin', status: 'quote_pending', quote: 'filled', date: true, doc: true },
    cursor: { x: 40, y: 68.7 },
    click: true,
    zoom: { scale: 1.5, at: { x: 50, y: 65 } }, phone: { x: 50, y: 50 },
    hold: 1500,
  },
  {
    label: 'Sent: the request turns Quote sent, valid for 14 days, and the client gets an email.',
    state: { view: 'admin', status: 'quote_sent', quote: 'filled', date: true, doc: true, send: true },
    cursor: { x: 65.3, y: 86.6 },
    click: true,
    zoom: { scale: 1.5, at: { x: 66.7, y: 38 } }, phone: { x: 75, y: 50 }, zoomAfter: true,
    hold: 2500,
  },
  {
    label: 'The client sees the price, the new date and the plan on the request itself, with 14 days to decide.',
    state: { view: 'client-quote', status: 'quote_sent', hover: 'accept' },
    cursor: { x: 60.6, y: 56.9 },
    zoom: { scale: 1.6, at: { x: 68.75, y: 42 } }, phone: { x: 74.75, y: 40 },
    hold: 2600,
  },
  {
    label: 'Accepting creates the invoice, so the app asks first and says what happens next.',
    state: { view: 'client-quote', status: 'quote_sent', accept: 'ask' },
    cursor: { x: 60.6, y: 56.9 },
    click: true,
    zoom: { scale: 1.6, at: { x: 50, y: 50 } },
    hold: 2100,
  },
  {
    label: 'Accepted: the invoice is made at once, due in 14 days, and the request waits as Awaiting payment.',
    state: { view: 'client-quote', status: 'awaiting_payment', accept: 'busy' },
    cursor: { x: 63.3, y: 68.1 },
    click: true,
    zoom: { scale: 1.6, at: { x: 68.75, y: 34 } }, phone: { x: 74.75, y: 34 },
    hold: 2600,
  },
  {
    label: 'Pay invoice opens a page inside Teloa with Stripe’s card fields, styled to match, not Stripe’s own site.',
    state: { view: 'pay', status: 'awaiting_payment', card: 'typing' },
    cursor: { x: 60.3, y: 51 },
    click: true,
    zoom: { scale: 1.45, at: { x: 65.5, y: 42 } }, phone: { x: 72, y: 50 },
    hold: 3700,
  },
  {
    label: 'The button says Processing…, then turns into a check mark before the page goes back to the project.',
    state: { view: 'pay', status: 'awaiting_payment', card: 'filled', pay: true, hover: 'pay' },
    cursor: { x: 62, y: 65.3 },
    click: true,
    zoom: { scale: 2.1, at: { x: 71.8, y: 62 } },
    hold: 2900,
  },
  {
    label: 'Stripe confirms the payment and the project moves to In progress by itself, with the invoice kept on hand.',
    state: { view: 'client-paid', status: 'in_progress' },
    cursor: null,
    zoom: { scale: 1.6, at: { x: 68.75, y: 36 } }, phone: { x: 74.75, y: 36 },
    hold: 4000,
  },
]

const STEP = { sendQuote: 2, date: 3, nextMonth: 4, pickDay: 5, doc: 6, send: 7, accept: 9, confirm: 10, payInvoice: 11, pay: 12 } as const

const URLS: Record<View, string> = {
  client: 'app.teloa.xyz/custom-requests?request=48',
  admin: 'admin.teloa.xyz/custom-requests?request=48',
  'client-quote': 'app.teloa.xyz/custom-requests?request=48',
  pay: 'app.teloa.xyz/custom-requests/48/pay',
  'client-paid': 'app.teloa.xyz/custom-requests?request=48',
}

export default function TeloaCustomQuoteDemo({ caption }: { caption?: string | null }) {
  const [url, setUrl] = useState(URLS.client)
  const render = useCallback((state: State, api: DemoApi) => <Flow state={state} api={api} onUrl={setUrl} />, [])
  return (
    <DemoStage<State>
      title="Teloa: custom work, quoted, accepted and paid inside the request"
      frame="browser"
      canvas={{ w: 1280, h: 800 }}
      url={url}
      steps={STEPS}
      render={render}
      caption={caption}
    />
  )
}

// ---------- helpers ----------

const EASE = [0.22, 1, 0.36, 1] as const
const CAPS = 'text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/45 uppercase'
const OUTLINE = 'inline-flex h-8 shrink-0 items-center gap-2 border border-[#373737] px-3.5 text-xs font-medium whitespace-nowrap text-[#F5F3F0]'
const LIGHT = 'inline-flex h-8 shrink-0 items-center justify-center gap-2 px-4 text-xs font-medium whitespace-nowrap text-[#181818] transition-colors duration-200'

/** True once `ms` have passed since `key` was set (at once with reduced motion); resets when the key changes. */
function useLater(key: string | null, ms: number) {
  const reduce = useReducedMotion()
  const [run, setRun] = useState<{ key: string | null; done: boolean }>({ key, done: false })
  if (run.key !== key) setRun({ key, done: false })
  useEffect(() => {
    if (!key || reduce) return
    const t = setTimeout(() => setRun((r) => (r.key === key ? { key, done: true } : r)), ms)
    return () => clearTimeout(t)
  }, [key, ms, reduce])
  return key !== null && (reduce || (run.key === key && run.done))
}

/** A new thread line or strip grows in from nothing; ones already there when the screen opens just show. */
function Grow({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? undefined : { height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className={`shrink-0 overflow-hidden ${className}`}>
      {children}
    </motion.div>
  )
}

/** Swaps a block for the next one: the old fades out, the new one grows in. */
function Swap({ id, children }: { id: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={id} initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden">
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

// ---------- the flow ----------

function Flow({ state, api, onUrl }: { state: State; api: DemoApi; onUrl: (url: string) => void }) {
  const reduce = useReducedMotion()
  const url = URLS[state.view]
  useEffect(() => onUrl(url), [url, onUrl])
  return (
    <TeloaRoot>
      <AnimatePresence initial={false}>
        <motion.div key={state.view} className="absolute inset-0" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.28 }}>
          {state.view === 'admin' ? <AdminScreen s={state} api={api} /> : state.view === 'pay' ? <PayPage s={state} api={api} /> : <ClientScreen s={state} api={api} />}
        </motion.div>
      </AnimatePresence>
    </TeloaRoot>
  )
}

// ---------- the requests page, shared by both apps ----------

function RequestsPage({ status, list, children }: { status: StatusKey; list: ReactNode; children: ReactNode }) {
  const count = (k: StatusKey) => (status === k ? 1 : 0) + OTHERS.filter((o) => o.status === k).length
  const filters: [string, number][] = [
    ['All', 3],
    ['Quote pending', count('quote_pending')],
    ['Quote sent', count('quote_sent')],
    ['Awaiting payment', count('awaiting_payment')],
    ['In progress', count('in_progress')],
    ['In review', 0],
    ['Overdue', 0],
  ]
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-6 pb-0">
      <div className="flex shrink-0 items-center justify-between gap-4">
        <h1 className="text-[28px]/[32px] font-medium tracking-[-0.07em]">Custom requests</h1>
        <div className="flex shrink-0 border border-[#373737]">
          <span className="flex h-8 items-center bg-[#F5F3F0]/[0.06] px-3.5 text-xs font-medium">List</span>
          <span className="flex h-8 items-center border-s border-[#373737] px-3.5 text-xs text-[#F5F3F0]/50">Board</span>
        </div>
      </div>
      <div className="inline-flex w-fit shrink-0 border border-[#373737]">
        {filters.map(([label, n], i) => (
          <span key={label} className={`flex h-9 items-center gap-2 px-3.5 text-xs whitespace-nowrap ${i ? 'border-s border-[#373737]' : ''} ${i === 0 ? 'bg-[#F5F3F0]/[0.06] font-medium text-[#F5F3F0]' : 'text-[#F5F3F0]/60'}`}>
            {label}
            <Num value={n} className={`text-[11px] font-normal ${i === 0 ? 'text-[#F5F3F0]/60' : 'text-[#F5F3F0]/35'}`} />
          </span>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 gap-4">
        {list}
        <Column className="flex-1">{children}</Column>
      </div>
    </div>
  )
}

/** A panel with the hatch band under it, down to the bottom of the window. */
function Column({ className = '', style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div className={`flex min-h-0 min-w-0 flex-col ${className}`} style={style}>
      {children}
      <div aria-hidden className="h-6 shrink-0 border-x border-[#373737]" style={stripes} />
    </div>
  )
}

type Row = { title: string; meta: string; status: StatusKey; date: string }

function RequestList({ rows, width, dense }: { rows: Row[]; width: number; dense?: boolean }) {
  return (
    <Column className="shrink-0" style={{ width }}>
      <section className="flex min-h-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#373737] bg-[#141414] px-4">
          <h2 className="flex items-center gap-2 text-[11px] font-medium">
            <span className="tracking-[0.04em] text-[#F5F3F0]/50 uppercase">Requests</span>
            <span className="font-normal text-[#F5F3F0]/35">{rows.length}</span>
          </h2>
          <span className="text-[11px] text-[#F5F3F0]/50">Newest first</span>
        </header>
        <ul className="min-h-0 flex-1 overflow-hidden">
          {rows.map((r, i) => (
            <li key={r.title} className={`flex items-start justify-between gap-4 border-b border-[#262626] px-4 py-3.5 ${i === 0 ? 'bg-[#F5F3F0]/[0.06]' : ''}`}>
              <span className="grid min-w-0 gap-1">
                <span className={`truncate font-medium ${dense ? 'text-xs' : 'text-[13px]'} ${i === 0 ? 'text-[#F5F3F0]' : dense ? 'text-[#F5F3F0]/95' : 'text-[#F5F3F0]/90'}`}>{r.title}</span>
                <span className={`truncate ${dense ? 'text-[11px] text-[#F5F3F0]/45' : 'text-xs text-[#F5F3F0]/50'}`}>{r.meta}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-2">
                <StatusTag status={r.status} />
                <span className={dense ? 'text-[10px] text-[#F5F3F0]/40' : 'text-[11px] text-[#F5F3F0]/45'}>{r.date}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </Column>
  )
}

/** RequestDetail: everything above the tabs on the #171717 block, the open tab on #0E0E0E. */
function Detail({ eyebrow, status, actions, before, properties, after, tabs, thread, composer, dense }: { eyebrow: string; status: ReactNode; actions?: ReactNode; before?: ReactNode; properties: { label: string; value: ReactNode; wide?: boolean }[]; after?: ReactNode; tabs: string[]; thread: ReactNode; composer: string; dense?: boolean }) {
  const columns = properties.reduce((n, p) => n + (p.wide ? 2 : 1), 0)
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
      <div className="shrink-0 overflow-hidden bg-[#171717]">
        <header className="flex items-start justify-between gap-4 border-b border-[#262626] px-5 py-[18px]">
          <div className="grid min-w-0 gap-1.5">
            <p className="text-[11px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">{eyebrow}</p>
            <h2 className="text-xl/6 font-medium break-words">{TITLE}</h2>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3 self-end">
            {status}
            {actions}
          </div>
        </header>
        {before}
        <dl className="grid border-b border-[#262626]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {properties.map((p, i) => (
            <div key={p.label} className={`grid min-w-0 content-start gap-1.5 border-[#262626] px-5 py-3.5 ${i < properties.length - 1 ? 'border-e' : ''} ${p.wide ? 'col-span-2' : ''}`}>
              <dt className={CAPS}>{p.label}</dt>
              <dd className={`truncate text-xs ${dense ? 'text-[#F5F3F0]/90' : 'font-medium text-[#F5F3F0]'}`}>{p.value}</dd>
            </div>
          ))}
        </dl>
        {after}
      </div>
      <div className="flex shrink-0 bg-[#171717]">
        {tabs.map((t, i) => (
          <span key={t} className={`flex h-10 flex-1 items-center justify-center border-[#262626] text-xs whitespace-nowrap ${i === 0 ? 'border-e bg-[#0E0E0E] font-medium' : `border-b ${dense ? 'text-[#F5F3F0]/55' : 'text-[#F5F3F0]/50'}`}`}>
            {t}
          </span>
        ))}
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden px-6 pb-5">{thread}</div>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#0E0E0E] to-transparent" />
      </div>
      <div className="flex min-h-14 shrink-0 items-center gap-3 border-t border-[#373737] bg-[#141414] py-2 ps-4 pe-2">
        <p className="flex-1 text-xs/5 text-[#F5F3F0]/40">{composer}</p>
        <span className="inline-flex size-8 items-center justify-center text-[#F5F3F0]/55"><Icon name="smile" /></span>
        <span className="inline-flex size-8 items-center justify-center text-[#F5F3F0]/55"><Icon name="paperclip" /></span>
        <span className="inline-flex size-10 shrink-0 items-center justify-center bg-[#F5F3F0] text-[#181818]"><Icon name="arrowRight" /></span>
      </div>
    </section>
  )
}

/** A thread line in the client's look: words at 50%, small tags, the time last. */
function Event({ time, children }: { time: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-5 text-center">
      <div className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[11px] text-[#F5F3F0]/50">{children}</div>
      <time className="text-[10px] text-[#F5F3F0]/30">{time}</time>
    </div>
  )
}

const Arrow = () => <span className="text-[#F5F3F0]/35">→</span>

// ---------- the client app ----------

function ClientScreen({ s, api }: { s: State; api: DemoApi }) {
  const accepting = s.accept === 'busy'
  const accepted = useLater(accepting ? 'accept' : null, 750)
  const paid = s.view === 'client-paid'
  const started = useLater(paid ? 'paid' : null, 1900)
  const status: Status = accepting && !accepted ? 'quote_sent' : paid && !started ? 'awaiting_payment' : s.status
  const sent = status !== 'quote_pending'
  const rows: Row[] = [{ title: TITLE, meta: 'Visuals that react to live sound', status, date: 'Nov 25' }, ...OTHERS.map((o) => ({ title: o.title, meta: o.brief, status: o.status, date: o.submitted }))]

  return (
    <AppShell
      surface="client"
      page="custom-requests"
      overlay={
        <>
          <AcceptWindow open={s.accept === 'ask' || (accepting && !accepted)} busy={accepting} onAccept={() => api.go(STEP.confirm)} onClose={() => api.go(STEP.accept - 1)} />
          <Toast message={accepted ? 'Quote accepted. Your invoice is ready to pay.' : null} />
        </>
      }
    >
      <RequestsPage status={status} list={<RequestList rows={rows} width={440} />}>
        <Detail
          eyebrow="Custom request"
          status={<StatusTag status={status} />}
          actions={
            <AnimatePresence initial={false}>
              {sent ? (
                <motion.span key="plan" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: EASE }} className="inline-flex h-8 items-center justify-center gap-2 border border-white/15 bg-[#0E0E0E] px-3.5 text-xs font-medium whitespace-nowrap">
                  Quote & project plan
                  <span className="font-normal text-[#F5F3F0]/60">↗</span>
                </motion.span>
              ) : null}
            </AnimatePresence>
          }
          before={<ClientQuote status={status} paid={paid} hover={s.hover} api={api} />}
          properties={[
            { label: 'Services', value: <span className="block whitespace-normal">{SERVICES}</span>, wide: true },
            { label: 'Submitted', value: 'Nov 25, 2026' },
            { label: 'Links', value: 'kally.xyz ↗' },
          ]}
          tabs={['Messages & activity', 'Project brief', 'Files']}
          composer="Write a message…"
          thread={
            <>
              <div className="shrink-0 pt-5"><DayDivider label="Nov 25" /></div>
              <Event time="9:12 AM">
                Custom Project created and status is <StatusTag status="quote_pending" size="sm" />
              </Event>
              <AnimatePresence initial={false}>
                {sent ? (
                  <Grow key="sent">
                    <Event time="10:46 AM">
                      <StatusTag status="quote_pending" size="sm" />
                      <Arrow />
                      <StatusTag status="quote_sent" size="sm" /> Waiting for your approval
                    </Event>
                    <div className="pt-5">
                      <Bubble from="teloa" time="10:48 AM">The quote and project plan are ready. Have a look and approve when you’re happy.</Bubble>
                    </div>
                  </Grow>
                ) : null}
                {status === 'awaiting_payment' || status === 'in_progress' ? (
                  <Grow key="approved">
                    <Event time="11:32 AM">
                      Quote approved <StatusTag status="awaiting_payment" size="sm" />
                    </Event>
                  </Grow>
                ) : null}
                {status === 'in_progress' ? (
                  <Grow key="paid">
                    <Event time="11:40 AM">
                      Payment confirmed <StatusTag status="in_progress" size="sm" />
                    </Event>
                  </Grow>
                ) : null}
              </AnimatePresence>
            </>
          }
        />
      </RequestsPage>
    </AppShell>
  )
}

function Figures() {
  return (
    <dl className="flex gap-8 border border-[#262626] bg-[#141414] px-4 py-3">
      <div className="grid gap-1.5">
        <dt className={CAPS}>Quote</dt>
        <dd className="text-base font-medium">{AMOUNT}</dd>
      </div>
      <div className="grid gap-1.5">
        <dt className={CAPS}>Delivery</dt>
        <dd className="text-base font-medium">{DELIVERY}</dd>
      </div>
    </dl>
  )
}

function QuoteStep({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-[#262626] px-5 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className={CAPS}>{title}</p>
        {aside ? <span className="text-[11px] text-[#F5F3F0]/45">{aside}</span> : null}
      </div>
      {children}
    </div>
  )
}

/** The quote's step above the properties, and the paid bar after Stripe. */
function ClientQuote({ status, paid, hover, api }: { status: Status; paid: boolean; hover?: Hover; api: DemoApi }) {
  if (paid) {
    const started = status === 'in_progress'
    return (
      <>
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#0F1712] px-5 py-3.5">
          <div className="grid min-w-0 gap-1">
            <p className="text-[13px] font-medium text-[#4ADE80]">Payment received</p>
            <p className="text-xs/[18px] text-[#F5F3F0]/70">{started ? `Thank you. ${AMOUNT} is paid and your project has started.` : `Thank you. ${AMOUNT} is paid and your project is about to start.`}</p>
          </div>
          <Button>Download invoice</Button>
        </div>
        <AnimatePresence initial={false}>
          {started ? (
            <Grow key="cells">
              <dl className="grid grid-cols-4 border-b border-[#262626]">
                {[['Quote', AMOUNT], ['Agreement', 'Accepted Nov 25'], ['Delivery', DELIVERY], ['Budget', BUDGET]].map(([label, value], i) => (
                  <div key={label} className={`grid min-w-0 content-start gap-1.5 border-[#262626] px-4 py-3.5 ${i < 3 ? 'border-e' : ''}`}>
                    <dt className={CAPS}>{label}</dt>
                    <dd className={`truncate font-medium ${i === 0 ? 'text-base' : 'text-xs'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
            </Grow>
          ) : null}
        </AnimatePresence>
      </>
    )
  }
  return (
    <Swap id={status}>
      {status === 'quote_pending' ? (
        <QuoteStep title="Quote pending">
          <p className="text-xs/[18px] text-[#F5F3F0]/70">We have received your custom project brief! Our team is reviewing your requirements and will attach a tailored quote package and timeline shortly.</p>
          <dl className="grid gap-1.5 border border-[#262626] bg-[#141414] px-4 py-3">
            <dt className={CAPS}>Delivery</dt>
            <dd className="flex flex-wrap items-baseline gap-x-2 text-base font-medium">
              {PROPOSED}
              <span className="text-[11px] font-normal text-[#F5F3F0]/50">Your proposed date. The quote confirms it.</span>
            </dd>
          </dl>
        </QuoteStep>
      ) : status === 'quote_sent' ? (
        <QuoteStep title="Quote & project plan" aside="Valid for 14 days">
          <p className="text-xs/[18px] text-[#F5F3F0]/70">{SUMMARY}</p>
          <Figures />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" state={hover === 'accept' ? 'hover' : 'idle'} onClick={() => api.go(STEP.accept)}>Accept quote</Button>
            <Button>Request changes</Button>
          </div>
        </QuoteStep>
      ) : (
        <QuoteStep title="Invoice" aside={DUE}>
          <Figures />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" state={hover === 'pay-invoice' ? 'hover' : 'idle'} onClick={() => api.go(STEP.payInvoice)}>Pay invoice</Button>
            <Button>View invoice</Button>
          </div>
          <p className="text-[11px] text-[#F5F3F0]/45">Payments are processed securely by Stripe. A receipt is emailed automatically.</p>
        </QuoteStep>
      )}
    </Swap>
  )
}

/** The OutcomeWindow "Accept this quote?": the done drawing, one line, Not yet / Accept quote. */
function AcceptWindow({ open, busy, onAccept, onClose }: { open: boolean; busy: boolean; onAccept: () => void; onClose: () => void }) {
  return (
    <Modal
      open={open}
      title="Accept this quote?"
      width={480}
      footer={
        <div className="ms-auto flex items-center gap-2">
          <button type="button" onClick={onClose} className="inline-flex h-9 cursor-pointer items-center justify-center border border-[#373737] px-4 text-xs font-medium whitespace-nowrap">Not yet</button>
          <button type="button" onClick={onAccept} disabled={busy} className="inline-flex h-9 cursor-pointer items-center justify-center px-4 text-xs font-medium whitespace-nowrap text-[#181818] disabled:cursor-default" style={{ backgroundImage: 'linear-gradient(120.79deg, #ffffff 23.78%, #a4a3a1 62.06%)', opacity: busy ? 0.5 : 1 }}>
            {busy ? 'Accepting…' : 'Accept quote'}
          </button>
        </div>
      }
    >
      <div className="grid justify-items-center gap-5 py-2">
        <DoneArt />
        <p className="max-w-[340px] text-center text-[13px]/5 text-balance text-[#F5F3F0]/70">
          <span className="text-[#F5F3F0]">{AMOUNT}</span> for “{TITLE}”. You’ll get an invoice to pay within 14 days, and work starts once it’s paid.
        </p>
      </div>
    </Modal>
  )
}

const GRID_PATH = [
  ...Array.from({ length: 18 }, (_, i) => `M${10.5 + i * 12} 0V140`),
  ...Array.from({ length: 11 }, (_, i) => `M0 ${10.5 + i * 12}H220`),
].join('')

/** A brief sheet with a check across it, on a fading grid. */
function DoneArt() {
  const id = `art${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const line = { stroke: '#F5F3F0', fill: 'none' } as const
  return (
    <svg viewBox="0 0 220 140" fill="none" aria-hidden="true" className="h-[112px] w-[176px]">
      <defs>
        <radialGradient id={`${id}f`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(110 70) scale(110 70)">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="140">
          <rect width="220" height="140" fill={`url(#${id}f)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        <path d={GRID_PATH} stroke="#F5F3F0" strokeOpacity="0.08" />
      </g>
      <rect x="74.5" y="22.5" width="72" height="90" fill="#141414" stroke="#F5F3F0" strokeOpacity="0.35" />
      <path d="M74.5 36.5H146.5" {...line} strokeOpacity="0.2" />
      <path d="M84 46.5H136M84 54.5H124" {...line} strokeOpacity="0.25" strokeDasharray="3 3" />
      <path d="M93 82.5L104 93.5L129 66.5" {...line} strokeOpacity="0.85" strokeWidth="2" />
      <path d="M74.5 122.5H146.5M74.5 119V126M146.5 119V126" {...line} strokeOpacity="0.2" />
    </svg>
  )
}

// ---------- the admin app ----------

function AdminScreen({ s, api }: { s: State; api: DemoApi }) {
  const sending = !!s.send
  const sentNow = useLater(sending ? 'send' : null, 750)
  const sent = s.status === 'quote_sent' && (!sending || sentNow)
  const status: Status = sent ? 'quote_sent' : 'quote_pending'
  const rows: Row[] = [{ title: TITLE, meta: `${CREATOR} · Unassigned`, status, date: sent ? 'Dec 18' : 'Dec 11' }, ...OTHERS.map((o) => ({ title: o.title, meta: `${CREATOR} · ${o.worker}`, status: o.status, date: o.due }))]

  return (
    <AppShell
      surface="admin"
      page="custom-requests"
      actions={<span className={`${LIGHT} bg-[#F5F3F0]`}>+ Create request</span>}
      overlay={
        <>
          <QuoteWindow s={s} open={!!s.quote && !(sending && sentNow)} sending={sending} api={api} />
          <Toast message={sentNow ? 'Custom quote sent successfully.' : null} />
        </>
      }
    >
      <RequestsPage status={status} list={<RequestList rows={rows} width={400} dense />}>
        <Detail
          dense
          eyebrow={`Custom request · ${CREATOR}`}
          status={
            <span className="flex h-8 items-center gap-2 border border-[#373737] ps-2 pe-2">
              <StatusTag status={status} />
              <Icon name="chevronDown" size={13} className="opacity-50" />
            </span>
          }
          actions={
            <>
              <span className={OUTLINE}>Quote & plan</span>
              <span className={OUTLINE}>
                <svg width={13} height={13} viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="square" aria-hidden="true" className="opacity-60">
                  <path d="M8 2.5H10.5V5M10.5 2.5L7.5 5.5M5 10.5H2.5V8M2.5 10.5L5.5 7.5" />
                </svg>
                Expand
              </span>
            </>
          }
          properties={[
            { label: 'Quote', value: <Num value={sent ? AMOUNT : '-'} /> },
            {
              label: 'Worker',
              value: (
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="text-[#F5F3F0]/50">Unassigned</span>
                  <span className="text-[11px] font-normal text-[#F5F3F0]/45">Assign</span>
                </span>
              ),
            },
            { label: sent ? 'Delivery' : 'Proposed delivery', value: <Num value={sent ? DELIVERY : PROPOSED} /> },
            { label: 'Budget', value: BUDGET },
          ]}
          after={<QuoteStrip sent={sent} hover={s.hover === 'send-quote'} onSend={() => api.go(STEP.sendQuote)} />}
          tabs={['Client thread', 'Internal thread', 'Project brief', 'Files']}
          composer={`Message ${CREATOR}…`}
          thread={
            <>
              <StaffEvent time="9:12 AM">
                Custom Project created and status is <span style={{ color: '#ED75FF' }}>Quote pending</span>
              </StaffEvent>
              <AnimatePresence initial={false}>
                {sent ? (
                  <Grow key="sent">
                    <StaffEvent time="10:46 AM">
                      Moved from <span style={{ color: '#ED75FF' }}>Quote pending</span> to <span style={{ color: '#60A5FA' }}>Quote sent</span>, waiting for the client’s approval
                    </StaffEvent>
                  </Grow>
                ) : null}
              </AnimatePresence>
            </>
          }
        />
      </RequestsPage>
    </AppShell>
  )
}

/** A thread line in the staff look: the time over the words, both small. */
function StaffEvent({ time, children }: { time: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-3 pt-4 text-center">
      <time className="text-[10px] font-medium text-white/50">{time}</time>
      <p className="text-[10px] text-white/50">{children}</p>
    </div>
  )
}

/** Quote needed, then Quote & plan sent. */
function QuoteStrip({ sent, hover, onSend }: { sent: boolean; hover: boolean; onSend: () => void }) {
  const note = 'text-[11px]/4 text-[#F5F3F0]/50'
  return (
    <Swap id={sent ? 'sent' : 'needed'}>
      <div className="grid gap-3 border-b border-[#262626] px-5 py-4">
        <div className="grid gap-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium">{sent ? 'Quote & plan sent' : 'Quote needed'}</p>
            {sent ? <span className="shrink-0 text-[11px] text-[#F5F3F0]/45">Valid for 14 days</span> : null}
          </div>
          <p className={note}>{sent ? SUMMARY : `Review the brief, then send your quote and project plan. Date asked for: ${PROPOSED}.`}</p>
        </div>
        {sent ? (
          <>
            <div className="flex items-center gap-3 border border-[#626262] px-3 py-2">
              <span className="text-[10px] font-medium text-[#F5F2F0]">{PLAN_DOC.name}</span>
              <span className="shrink-0 text-[9px] font-medium text-[#F5F2F0]/40">{PLAN_DOC.size}</span>
              <span className="ms-auto inline-flex shrink-0 items-center border border-[#D3D3D3] px-3 py-1.5 text-[10px]/tight font-medium text-[#181818]" style={{ backgroundImage: 'linear-gradient(120.79deg, #ffffff 23.78%, #a4a3a1 62.06%)' }}>View</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className={OUTLINE}>Edit quote</span>
              <span className={`${OUTLINE} text-[#F87171]`}>Cancel quote</span>
            </div>
          </>
        ) : (
          <div>
            <button type="button" onClick={onSend} className={`${LIGHT} cursor-pointer ${hover ? 'bg-white' : 'bg-[#F5F3F0]'}`}>Send quote & plan</button>
          </div>
        )}
      </div>
    </Swap>
  )
}

const MODAL_LABEL = 'text-[11px] font-medium text-[#F5F3F0]/60'
const MODAL_INPUT = 'flex h-10 w-full min-w-0 items-center border bg-[#141414] px-3 text-xs transition-colors duration-200'

/** The window "Send quote & plan". */
function QuoteWindow({ s, open, sending, api }: { s: State; open: boolean; sending: boolean; api: DemoApi }) {
  const typing = s.quote === 'typing'
  const amount = useTyped('29000', { play: typing, ms: 120, jitter: 50, delay: 250 })
  const amountDone = amount.length === 5
  const summary = useTyped(SUMMARY, { play: typing, ms: 12, jitter: 8, delay: 1150 })
  const summaryOn = typing && amountDone
  const canSend = !!s.date && !!s.doc
  return (
    <>
      <Modal
        open={open}
        title="Send quote & plan"
        subtitle={`${TITLE} · ${CREATOR}`}
        width={560}
        footer={
          <>
            <span className="inline-flex h-9 shrink-0 items-center justify-center border border-[#373737] px-4 text-xs font-medium whitespace-nowrap">Cancel</span>
            <button type="button" onClick={() => api.go(STEP.send)} className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 bg-[#F5F3F0] px-4 text-xs font-medium whitespace-nowrap text-[#181818] transition-opacity duration-300" style={{ opacity: canSend && !sending ? 1 : 0.5 }}>
              {sending ? 'Sending…' : 'Send quote & plan'}
            </button>
          </>
        }
      >
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <p className={MODAL_LABEL}>Quote amount</p>
            <span className="text-[10px] text-[#F5F3F0]/40">Client budget: {BUDGET}</span>
          </div>
          <div className={`${MODAL_INPUT} gap-2.5 ${typing && !amountDone ? 'border-[#F5F3F0]/30' : 'border-[#373737]'}`}>
            <span className="text-[#F5F3F0]/60">$</span>
            <span className={amount ? '' : 'text-[#F5F3F0]/40'}>
              {amount || (typing ? '' : '0')}
              {typing && !amountDone ? <Caret /> : null}
            </span>
          </div>
        </div>

        <div className="grid gap-2">
          <p className={MODAL_LABEL}>Project plan summary</p>
          <div className={`min-h-20 w-full border bg-[#141414] px-3 py-2.5 text-xs/[18px] whitespace-pre-wrap transition-colors duration-200 ${summaryOn && summary.length < SUMMARY.length ? 'border-[#F5F3F0]/30' : 'border-[#373737]'}`}>
            {summary || summaryOn ? (
              <>
                {summary}
                {summaryOn && summary.length < SUMMARY.length ? <Caret /> : null}
              </>
            ) : (
              <span className="text-[#F5F3F0]/40">What you’ll deliver, how many rounds, anything the client should know.</span>
            )}
          </div>
        </div>

        <div className="grid gap-2">
          <p className={MODAL_LABEL}>
            Delivery date <span className="text-[#F5F3F0]/45">(required)</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-[11px]/4 text-[#F5F3F0]/55">
            Client proposed <span className="text-[#F5F3F0]/85">{PROPOSED}</span>
            <span className="text-[#F5F3F0]/70 underline underline-offset-2">Use this date</span>
          </p>
          <button type="button" onClick={() => api.go(STEP.date)} className={`${MODAL_INPUT} cursor-pointer justify-between text-start ${s.cal ? 'border-[#F5F3F0]/30' : 'border-[#373737]'}`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={s.date ? 'picked' : 'pick'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }} className={s.date ? '' : 'text-[#F5F3F0]/40'}>
                {s.date ? DELIVERY : 'Pick a date'}
              </motion.span>
            </AnimatePresence>
            <Icon name="chevronDown" size={13} className="opacity-50" />
          </button>
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <p className={MODAL_LABEL}>Plan document</p>
            <span className="text-[10px] text-[#F5F3F0]/40">Required · added to Files</span>
          </div>
          <div className="flex border border-[#373737]">
            <span className="flex h-8 flex-1 items-center justify-center text-[11px] text-[#F5F3F0]/50">Paste a link</span>
            <span className="flex h-8 flex-1 items-center justify-center border-s border-[#373737] bg-[#F5F3F0]/[0.06] text-[11px] font-medium">Upload a file</span>
          </div>
          <button type="button" onClick={() => api.go(STEP.doc)} className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 border border-dashed border-[#444444] px-4 py-3 text-start">
            <span className="flex min-w-0 items-center gap-2.5 text-xs text-[#F5F3F0]/80">
              <Icon name={s.doc ? 'fileText' : 'upload'} size={13} className="shrink-0 opacity-60" />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={s.doc ? 'file' : 'empty'} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="truncate">
                  {s.doc ? PLAN_DOC.name : 'Choose a PDF or DOC, up to 20MB'}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="shrink-0 text-[11px] text-[#F5F3F0]/45">{s.doc ? 'Remove' : 'Browse'}</span>
          </button>
        </div>

        <p className="flex items-start gap-2.5 border border-[#373737] px-3 py-2.5 text-[11px]/4 text-[#F5F3F0]/55">
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0 opacity-60">
            <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 7l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
          </svg>
          {CREATOR} gets an email and sees the quote in their thread. They approve it, then pay.
        </p>
      </Modal>
      <DatePopover month={open ? s.cal : undefined} api={api} />
    </>
  )
}

/** Where the picker opens: under the Delivery date button, as the app's popover does (sideOffset 4). */
const POPOVER = { left: 379, top: 445 }

function DatePopover({ month, api }: { month?: 'nov' | 'dec'; api: DemoApi }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {month ? (
        <motion.div key="cal" className="absolute z-[55]" style={POPOVER} initial={reduce ? false : { opacity: 0, scale: 0.95, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.16 }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={month} initial={reduce ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -14 }} transition={{ duration: 0.18 }} className="relative">
              {month === 'nov' ? <Calendar month="November 2026" firstWeekday={0} days={30} today={25} /> : <Calendar month="December 2026" firstWeekday={2} days={31} hovered={18} onPick={(d) => (d === 18 ? api.go(STEP.pickDay) : undefined)} />}
              {month === 'nov' ? <button type="button" aria-label="Next month" onClick={() => api.go(STEP.nextMonth)} className="absolute end-2 top-2 size-6 cursor-pointer" /> : null}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

// ---------- the pay page ----------

function PayPage({ s, api }: { s: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const loaded = useLater(s.card === 'typing' ? 'card' : null, 650)
  const ready = s.card === 'filled' || loaded
  const play = s.card === 'typing' && ready
  const number = useTyped(CARD.number, { play, ms: 52, jitter: 30, delay: 250 })
  const expiry = useTyped(CARD.expiry, { play, ms: 70, jitter: 30, delay: 1750 })
  const cvc = useTyped(CARD.cvc, { play, ms: 90, jitter: 40, delay: 2500 })
  const focus = !play ? null : number.length < CARD.number.length ? 'number' : expiry.length < CARD.expiry.length ? 'expiry' : cvc.length < CARD.cvc.length ? 'cvc' : null
  const paying = !!s.pay
  const done = useLater(paying ? 'pay' : null, 1300)
  const button = done ? 'done' : paying ? 'paying' : ready ? 'ready' : 'loading'

  return (
    <TeloaRoot className="flex flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#373737] bg-[#141414] px-6">
        <img src="/demos/teloa/teloa-logo-white.svg" alt="Teloa" className="h-6 w-auto" />
        <span className="inline-flex h-9 items-center border border-white/15 bg-[#0E0E0E] px-4 text-xs font-medium whitespace-nowrap">← Back to app</span>
      </header>
      <main className="mx-auto w-[1120px] shrink-0 border-x border-b border-[#373737]">
        <div className="grid grid-cols-2">
          <div className="flex min-w-0 flex-col border-e border-[#373737]">
            <div className="flex flex-col items-start gap-6 border-b border-[#373737] px-[60px] py-10">
              <span className="inline-flex h-9 items-center border border-white/15 px-3 text-xs font-medium">← Back to project</span>
              <div className="grid gap-3">
                <Heading size={44}>Pay your invoice</Heading>
                <p className="text-base/[22px] text-[#F5F3F0]/70">Work starts as soon as your payment goes through.</p>
              </div>
              <span className="inline-flex h-[38px] items-center border border-white/15 px-4 text-sm font-medium">View invoice</span>
            </div>
            <dl className="border-b border-[#373737] px-[60px] py-3">
              {[['Project', TITLE], ['Delivery', DELIVERY]].map(([label, value], i) => (
                <div key={label} className={`flex justify-between gap-4 py-3.5 text-[13px]/[17px] ${i === 0 ? 'border-b border-[#262626]' : ''}`}>
                  <dt className="text-[#F5F3F0]/50">{label}</dt>
                  <dd className="min-w-0 text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <SlantStripes />
          </div>

          <div className="mx-auto flex w-full max-w-[460px] min-w-0 flex-col gap-5 px-5 py-10">
            <div className="flex items-center justify-between gap-4 border-y border-[#373737] py-3.5">
              <div className="grid gap-1">
                <p className="text-[13px] font-medium">Total due</p>
                <p className="text-[11px] text-[#F5F3F0]/50">{DUE}</p>
              </div>
              <p className="text-2xl whitespace-nowrap text-white">{AMOUNT}</p>
            </div>
            <div className="flex items-center justify-between gap-3 border border-white/15 bg-white/5 px-4 py-3.5">
              <p className="flex items-center gap-2.5 text-[13px] font-medium">
                <Icon name="lock" size={14} />
                Secure payment by
              </p>
              <StripeLogo />
            </div>

            {/* Stripe's Payment Element, in the app's APPEARANCE (night, labels above, square, Geist Mono). */}
            <div className="relative min-h-[236px]" style={{ letterSpacing: 'normal' }}>
              <AnimatePresence initial={false}>
                {ready ? (
                  <motion.div key="fields" className="grid gap-4" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                    <StripeField label="Card number" value={number} placeholder="1234 1234 1234 1234" focused={focus === 'number'} right={<Brands visa={number.length > 0} />} />
                    <div className="grid grid-cols-2 gap-3">
                      <StripeField label="Expiration date" value={expiry} placeholder="MM / YY" focused={focus === 'expiry'} />
                      <StripeField label="Security code" value={cvc} placeholder="CVC" focused={focus === 'cvc'} right={<CvcIcon />} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <StripeField label="Country" value="United States" right={<Icon name="chevronDown" size={14} className="text-[#A9A7A4]" />} />
                      <StripeField label="ZIP code" value="10001" />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="loading" className="absolute inset-0 grid content-start gap-4" animate={reduce ? undefined : { opacity: [1, 0.5, 1] }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 1.2, repeat: Infinity }}>
                    {[0, 1, 2].map((r) => (
                      <div key={r} className={r === 1 ? 'grid grid-cols-2 gap-3' : 'grid'}>
                        {(r === 1 ? [0, 1] : [0]).map((c) => (
                          <div key={c} className="grid gap-2">
                            <div className="h-4 w-20 bg-white/5" />
                            <div className="h-11 border border-[#373737] bg-[#141414]" />
                          </div>
                        ))}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => api.go(STEP.pay)}
              className="relative inline-flex h-10 w-full cursor-pointer items-center justify-center border border-[#D3D3D3] text-sm/[18px] font-medium text-[#181818] transition-opacity duration-200"
              style={{ backgroundImage: s.hover === 'pay' && !paying ? 'linear-gradient(120.79deg, #a4a3a1 23.78%, #ffffff 62.06%)' : 'linear-gradient(120.79deg, #ffffff 23.78%, #a4a3a1 62.06%)', opacity: button === 'loading' || button === 'paying' ? 0.5 : 1 }}
            >
              {button === 'done' ? (
                <motion.svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" aria-label="Payment successful" initial={reduce ? false : { scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.2 }}>
                  <path d="M20 6 9 17l-5-5" />
                </motion.svg>
              ) : button === 'paying' ? (
                'Processing…'
              ) : (
                `Pay ${AMOUNT}`
              )}
            </button>
            <p className="text-center text-[11px]/[17px] text-balance text-[#F5F3F0]/45">Your card details go straight to Stripe. Teloa never sees or stores your card number. A receipt is emailed to you.</p>
          </div>
        </div>
        <div aria-hidden className="h-20 border-t border-[#373737]" style={stripes} />
      </main>
      <p className="shrink-0 pt-7 pb-10 text-center text-xs text-[#F5F3F0]/50">
        Not ready yet? <span className="font-medium text-[#F5F3F0] underline underline-offset-2">Go to app</span>
      </p>
    </TeloaRoot>
  )
}

/** One of Stripe's fields as the app's APPEARANCE draws it: 12px label above, #141414 box, #373737 line, #8A8987 when focused. */
function StripeField({ label, value, placeholder, focused, right }: { label: string; value: string; placeholder?: string; focused?: boolean; right?: ReactNode }) {
  return (
    <div className="grid min-w-0">
      <span style={{ fontSize: 12, lineHeight: '16px', color: '#A7A5A3', marginBottom: 8 }}>{label}</span>
      <div className="flex items-center justify-between gap-2" style={{ padding: '12px 14px', border: `1px solid ${focused ? '#8A8987' : '#373737'}`, backgroundColor: '#141414', fontSize: 14, lineHeight: '18px', transition: 'border-color 150ms' }}>
        <span className="min-w-0 truncate" style={{ color: value ? '#F5F3F0' : '#7A7977' }}>
          {value || (focused ? '' : placeholder)}
          {focused ? <Caret /> : null}
        </span>
        {right}
      </div>
    </div>
  )
}

/** The card brands Stripe shows in the number field; once a 4 is typed only Visa stays. */
function Brands({ visa }: { visa: boolean }) {
  const reduce = useReducedMotion()
  const chip = (key: string, body: ReactNode, fill: string) => (
    <motion.svg key={key} width={24} height={16} viewBox="0 0 24 16" aria-hidden="true" initial={reduce ? false : { opacity: 0, width: 0 }} animate={{ opacity: 1, width: 24 }} exit={reduce ? undefined : { opacity: 0, width: 0 }} transition={{ duration: 0.25 }} className="block shrink-0 overflow-hidden">
      <rect width="24" height="16" rx="2" fill={fill} />
      {body}
    </motion.svg>
  )
  return (
    <span className="flex shrink-0 items-center gap-1">
      {chip('visa', <text x="12" y="10.6" textAnchor="middle" fontSize="7" fontWeight="800" fontStyle="italic" letterSpacing="-0.2" fill="#1A1F71" fontFamily="Arial, Helvetica, sans-serif">VISA</text>, '#FFFFFF')}
      <AnimatePresence initial={false}>
        {visa ? null : (
          <>
            {chip('mc', <><circle cx="10" cy="8" r="4" fill="#EB001B" /><circle cx="14" cy="8" r="4" fill="#F79E1B" fillOpacity="0.9" /></>, '#252525')}
            {chip('amex', <path d="M4 10.6l1.6-5.2h1.6l1.6 5.2H7.5l-.3-1H5.6l-.3 1zm1.9-2.1h1L6.4 6.8zM9.6 10.6V5.4h1.6l.9 2.6.9-2.6h1.6v5.2h-1.1V7.2l-1 3.4h-.8l-1-3.4v3.4zM15.6 10.6V5.4H20v1h-3.2v1.1H20v1h-3.2v1.1H20v1z" fill="#FFFFFF" />, '#1F72CD')}
            {chip('discover', <circle cx="15" cy="8" r="3" fill="#F48120" />, '#FFFFFF')}
          </>
        )}
      </AnimatePresence>
    </span>
  )
}

function CvcIcon() {
  return (
    <svg width={24} height={16} viewBox="0 0 24 16" aria-hidden="true" className="shrink-0">
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="#7A7977" />
      <rect x="0.5" y="3" width="23" height="3" fill="#7A7977" />
      <rect x="14" y="9" width="7" height="3" rx="0.5" fill="none" stroke="#A9A7A4" />
    </svg>
  )
}

/** Stripe's official wordmark. */
function StripeLogo() {
  return (
    <svg role="img" aria-label="Stripe" viewBox="0 0 60 27" fill="#fff" className="h-[27px] w-[60px] shrink-0">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M59.321 14.2632C59.321 10.0998 57.305 6.81478 53.4512 6.81478C49.5812 6.81478 47.2394 10.0998 47.2394 14.2308C47.2394 19.125 50.0024 21.5964 53.9714 21.5964C55.9064 21.5964 57.3698 21.1572 58.475 20.5398V17.2872C57.3698 17.8398 56.1008 18.1818 54.4916 18.1818C52.9148 18.1818 51.5162 17.6292 51.3362 15.7104H59.2886C59.2886 15.498 59.321 14.652 59.321 14.2632ZM51.2876 12.717C51.2876 10.881 52.4108 10.116 53.435 10.116C54.425 10.116 55.4834 10.8792 55.4834 12.717H51.2876ZM40.961 6.81478C39.368 6.81478 38.3438 7.56178 37.775 8.08198L37.5626 7.07398H33.9842V26.037L38.0504 25.173L38.0666 20.5722C38.6516 20.9952 39.5138 21.5982 40.9466 21.5982C43.8554 21.5982 46.5068 19.2546 46.5068 14.0994C46.4888 9.38338 43.805 6.81478 40.961 6.81478ZM39.9854 18.0198C39.026 18.0198 38.4554 17.6778 38.0666 17.2548L38.0504 11.2212C38.4734 10.7496 39.0584 10.4238 39.9854 10.4238C41.465 10.4238 42.4892 12.0834 42.4892 14.2128C42.4892 16.3926 41.4794 18.0198 39.9854 18.0198ZM32.4722 4.97698V1.67578L28.3898 2.53798V5.85538L32.4722 4.97698ZM28.3898 7.09018H32.4722V21.3192H28.3898V7.09018ZM24.0158 8.29438L23.7566 7.09018H20.243V21.321H24.3092V11.6766C25.2686 10.4238 26.894 10.6506 27.398 10.8306V7.09018C26.8778 6.89578 24.9752 6.53758 24.0158 8.29438ZM15.8852 3.56218L11.9162 4.40818L11.9 17.433C11.9 19.8396 13.7054 21.6126 16.112 21.6126C17.4458 21.6126 18.4214 21.3696 18.9578 21.0762V17.775C18.4376 17.9856 15.869 18.7344 15.869 16.3278V10.5552H18.9578V7.09018H15.869L15.8852 3.56218ZM4.89263 11.2212C4.89263 10.5876 5.41283 10.3428 6.27323 10.3428C7.50983 10.3428 9.07043 10.7172 10.307 11.3832V7.56178C9.02359 7.05576 7.65457 6.80212 6.27503 6.81478C2.97203 6.81478 0.777832 8.53738 0.777832 11.4174C0.777832 15.9048 6.95723 15.1902 6.95723 17.1234C6.95723 17.8722 6.30743 18.117 5.39663 18.117C4.04663 18.117 2.32223 17.5644 0.956032 16.8156V20.6856C2.46803 21.3372 3.99803 21.6126 5.39663 21.6126C8.77883 21.6126 11.1026 19.9386 11.1026 17.0262C11.0882 12.1806 4.89263 13.0428 4.89263 11.2212Z"
      />
    </svg>
  )
}

/** The dashed diagonal lines under the payment intro. */
function SlantStripes() {
  const id = `slant${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg aria-hidden="true" className="block min-h-[240px] w-full flex-1">
      <defs>
        <pattern id={id} width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="60" stroke="#F5F3F0" strokeOpacity="0.3" strokeDasharray="6 6" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
