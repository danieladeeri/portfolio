'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { DemoStage, type DemoApi, type DemoStep } from './stage'
import { ACTIVITY, AppShell, Caret, ClientDashboard, Icon, REQUESTS, SidePanel, useTyped, type ActivityEntry, type TeloaRequest } from './teloa-ui'
import { MetalSparkle } from './teloa-metal'

/*
 * Ask Teloa (Teloa Intelligence) in the client app, drawn and worded the way the
 * app's own panel is. A card changes nothing until it is clicked; then the panel
 * reloads the page behind, so the dashboard shows the change.
 */

// ---------- the script ----------

const PHASES = ['closed', 'open', 'typing1', 'thinking1', 'answer1', 'approving', 'approved', 'typing2', 'thinking2', 'answer2', 'confirming', 'created', 'closed2'] as const
type Phase = (typeof PHASES)[number]
type State = { phase: Phase }

const STEP = Object.fromEntries(PHASES.map((p, i) => [p, i])) as Record<Phase, number>
/** The phase has been reached. */
const at = (phase: Phase, from: Phase) => STEP[phase] >= STEP[from]

// ---------- copy ----------

/** The panel's placeholder and four of its "Try asking" questions (two about the work, two about how Teloa works). */
const PLACEHOLDER = 'Which requests are due this week?'
const SUGGESTIONS = ['What’s in progress right now?', 'Is anything waiting for my review?', 'How do revisions work?', 'Can I pause my plan right now?']

type Seg = { text: string; bold?: boolean }
type CardSpec = { title: string; rows: [string, string][]; note: string; confirm: string; outcome: string; link: string }
type Ask = {
  question: string
  /** Each lookup: the line while it runs, then the line it leaves (Assistant::doneText). */
  checks: [string, string][]
  intro: Seg[]
  items?: Seg[][]
  card: CardSpec
  replies: string[]
}

const ASKS: [Ask, Ask] = [
  {
    question: "What's waiting on me this week?",
    // FindRequests, RequestDeliveries
    checks: [
      ['Looking through your requests', 'Looked through your requests'],
      ['Checking the deliveries', 'Checked the deliveries'],
    ],
    intro: [{ text: 'Two things need you this week:' }],
    items: [
      [{ text: 'Mobile onboarding screens', bold: true }, { text: ': v2 is ready to approve.' }],
      [{ text: 'Investor deck refresh', bold: true }, { text: ': confirm the Q4 numbers for v4.' }],
    ],
    // ApproveDelivery::propose / perform
    card: {
      title: 'Approve delivery',
      rows: [
        ['Request', 'Mobile onboarding screens'],
        ['Version', 'v2 (final)'],
        ['Files', 'onboarding-flow-v2.png'],
      ],
      note: 'The team is told you approved it.',
      confirm: 'Approve v2',
      outcome: 'Approved.',
      link: 'Open request',
    },
    replies: ["Where's the latest deck?", "What's due next?"],
  },
  {
    question: 'Start a request: a launch email for the visualizer app, in our brand colours.',
    // PlanOverview, RequestTypes
    checks: [
      ['Checking your plan and slots', 'Checked your plan and slots'],
      ['Checking the request types', 'Checked the request types'],
    ],
    intro: [{ text: 'Here it is, ready to send.' }],
    // CreatePlanRequest::propose / perform, with no free slot; the outcome is the New request form's own message
    card: {
      title: 'New plan request',
      rows: [
        ['Title', 'Visualizer launch email'],
        ['Request type', 'Email Templates (Marketing)'],
        ['Brief', 'A launch email for the visualizer app, in our brand colours.'],
        ['Proposed due date', 'Not set'],
      ],
      note: 'All your plan slots are in use, so this joins your queue and starts when a slot opens.',
      confirm: 'Submit request',
      outcome: 'Plan request added to your queue.',
      link: 'Open Plan requests',
    },
    replies: ["What's in my queue?", "What's due next?"],
  },
]

// ---------- the page behind ----------

/** After the approval: the request is completed, the freed slot takes the oldest queued request, and both move to the top (the table is newest-updated first). */
const PROMOTED: TeloaRequest[] = (() => {
  const by = (t: string) => REQUESTS.find((r) => r.title === t)!
  const holiday: TeloaRequest = { ...by('Holiday ad set'), status: 'timeline_pending' }
  const onboarding: TeloaRequest = { ...by('Mobile onboarding screens'), status: 'completed' }
  return [holiday, onboarding, ...REQUESTS.filter((r) => r !== by('Holiday ad set') && r !== by('Mobile onboarding screens'))]
})()

const NEW_ROW: TeloaRequest = {
  title: 'Visualizer launch email',
  kind: 'plan',
  type: 'Marketing',
  activityType: 'Email Templates',
  submitted: 'Dec 5, 2026',
  date: 'Dec 5',
  brief: 'A launch email for the visualizer app, in our brand colours.',
  status: 'queued',
}

/** After the approval (DashboardController's counts): the promoted request waits on its timeline, nothing is in review. */
const STATS_AFTER = { active: 2, custom: 3, inProgress: 2, timelinePending: 1, inReview: 0 }

/**
 * What the approval adds to the client's Recent activity. The status change
 * isn't sent to the person who made it, but the promotion is.
 */
const ACTIVITY_AFTER: { day: string; items: ActivityEntry[] }[] = [
  {
    day: 'DEC 5',
    items: [{ before: 'A slot opened up, so', request: 'Holiday ad set', after: 'is now active. We’ll confirm its timeline next.', time: '10:42 AM', unread: true }],
  },
  ...ACTIVITY,
]

// ---------- timing ----------

type Token = { text: string; bold?: boolean }
const tokens = (segs: Seg[]): Token[] => segs.flatMap((s) => (s.text.match(/\S+\s*/g) ?? []).map((text) => ({ text, bold: s.bold })))
const BLOCKS = ASKS.map((a) => [tokens(a.intro), ...(a.items ?? []).map(tokens)])
const WORDS = BLOCKS.map((b) => b.reduce((n, block) => n + block.length, 0))

/** A word every 50 ms, then the card 400 ms after the last word, then the quick replies. */
const ANSWER_TIMES = WORDS.map((n) => [...Array.from({ length: n }, (_, i) => 50 * (i + 1)), n * 50 + 400, n * 50 + 900])
/** "Thinking", the first lookup running, it's done and the second runs, both done. */
const THINK_TIMES = [500, 1100, 1700]

/**
 * How many of `times` (ms after the phase starts) have passed. All of them
 * when not playing (a later phase) or with reduced motion.
 */
function useTimeline(times: number[], play: boolean, key: string) {
  const reduce = useReducedMotion()
  const [run, setRun] = useState({ key, play, n: 0 })
  if (run.key !== key || run.play !== play) setRun({ key, play, n: 0 })
  useEffect(() => {
    if (!play || reduce) return
    const timers = times.map((t, i) => setTimeout(() => setRun((r) => (r.key === key ? { ...r, n: Math.max(r.n, i + 1) } : r)), t))
    return () => timers.forEach(clearTimeout)
  }, [times, play, reduce, key])
  if (!play || reduce) return times.length
  return run.key === key && run.play === play ? run.n : 0
}

type Stage = 'think' | 'answer' | 'running' | 'done'
const STAGES: [Phase, Stage][][] = [
  [['thinking1', 'think'], ['answer1', 'answer'], ['approving', 'running'], ['approved', 'done']],
  [['thinking2', 'think'], ['answer2', 'answer'], ['confirming', 'running'], ['created', 'done']],
]
const stageOf = (phase: Phase, i: number): Stage | null => STAGES[i].reduce<Stage | null>((s, [p, st]) => (at(phase, p) ? st : s), null)

// ---------- panel parts ----------

const EASE_OUT = [0.22, 1, 0.36, 1] as const
const enter = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.25, ease: EASE_OUT } }

/** The card's state chip. */
const CHIPS = {
  pending: { label: 'Waiting for you', color: '#FFE293' },
  running: { label: 'Working', color: '#FFE293' },
  done: { label: 'Done', color: '#4ADE80' },
} as const

/** A confirm card, as ConfirmCard draws it: rows, a note while it waits, then Cancel and the tool's own button. */
function ConfirmCard({ card, status, onConfirm, id }: { card: CardSpec; status: keyof typeof CHIPS; onConfirm?: () => void; id: string }) {
  const reduce = useReducedMotion()
  const chip = CHIPS[status]
  return (
    <motion.section {...(reduce ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, ease: EASE_OUT } })} data-t={`${id}-card`} className="border border-[#262626] bg-[#141414]">
      <header className="flex items-center justify-between gap-3 border-b border-[#262626] px-3.5 py-3">
        <h3 className="text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/80 uppercase">{card.title}</h3>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={status}
            initial={reduce ? false : { opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1, boxShadow: status === 'done' && !reduce ? [`0 0 0 0px ${chip.color}66`, `0 0 0 7px ${chip.color}00`] : `0 0 0 0px ${chip.color}00` }}
            exit={reduce ? undefined : { opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.22, ease: EASE_OUT, boxShadow: { duration: 0.9 } }}
            data-t={`${id}-chip`}
            className="inline-flex h-5 shrink-0 items-center border px-1.5 text-[10px] font-medium"
            style={{ color: chip.color, backgroundColor: `${chip.color}14`, borderColor: `${chip.color}26` }}
          >
            {chip.label}
          </motion.span>
        </AnimatePresence>
      </header>
      <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2.5 px-3.5 py-3.5 text-xs">
        {card.rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-[11px] text-[#F5F3F0]/45">{label}</dt>
            <dd className="break-words whitespace-pre-wrap text-[#F5F3F0]">{value}</dd>
          </div>
        ))}
      </dl>
      {/* The note shows only while the card waits; it folds away once clicked. */}
      <div className="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ gridTemplateRows: status === 'pending' ? '1fr' : '0fr' }}>
        <div className="min-h-0 overflow-hidden">
          <p className="border-t border-[#262626] px-3.5 py-3 text-[11px]/5 text-[#F5F3F0]/60">{card.note}</p>
        </div>
      </div>
      <footer className="flex h-[54px] flex-wrap items-center gap-2 border-t border-[#262626] px-3.5 py-3">
        {status === 'done' ? (
          <motion.span key="done" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} data-t={`${id}-outcome`} className="contents">
            <span className="me-auto text-[11px]/5 text-[#F5F3F0]/70">{card.outcome}</span>
            <span className="inline-flex h-8 items-center border border-[#262626] px-3.5 text-xs font-medium text-[#F5F3F0]">{card.link}</span>
          </motion.span>
        ) : (
          <>
            <span className="me-auto text-[11px] text-[#F5F3F0]/45">{status === 'running' ? 'Working on it…' : 'Expires in 30 min'}</span>
            <span className={`inline-flex h-8 items-center border border-[#262626] px-3.5 text-xs font-medium text-[#F5F3F0] ${status === 'running' ? 'opacity-50' : ''}`}>Cancel</span>
            <button
              type="button"
              tabIndex={onConfirm ? 0 : -1}
              onClick={onConfirm}
              data-t={`${id}-confirm`}
              className={`inline-flex h-8 items-center bg-[#F5F3F0] px-3.5 text-xs font-medium text-[#0E0E0E] transition-opacity ${status === 'running' ? 'opacity-60' : ''} ${onConfirm ? 'cursor-pointer hover:bg-white' : 'cursor-default'}`}
            >
              {card.confirm}
            </button>
          </>
        )}
      </footer>
    </motion.section>
  )
}

/** The status line while it works: a spinner and what it is doing. */
function Working({ text }: { text: string }) {
  const reduce = useReducedMotion()
  return (
    <p className="flex items-center gap-2 text-[11px] text-[#F5F3F0]/55" role="status">
      <span className="size-3 shrink-0 animate-spin rounded-full border border-[#F5F3F0]/20 border-t-[#F5F3F0]/70" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={text} initial={reduce ? false : { opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -3 }} transition={{ duration: 0.16 }}>
          {text}
        </motion.span>
      </AnimatePresence>
    </p>
  )
}

/** The model's reply, written out word by word: paragraphs, square-bulleted lists, bold. */
function Answer({ blocks, shown }: { blocks: Token[][]; shown: number }) {
  // Words before each block, so each block shows its share of `shown`.
  const starts = blocks.map((_, i) => blocks.slice(0, i).reduce((n, b) => n + b.length, 0))
  const parts = blocks.map((block, i) => block.slice(0, Math.max(0, shown - starts[i])))
  const words = (list: Token[]) => list.map((w, i) => (w.bold ? <strong key={i} className="font-medium text-[#F5F3F0]">{w.text}</strong> : <span key={i}>{w.text}</span>))
  const [intro, ...items] = parts
  return (
    <div className="flex flex-col gap-3 text-xs/5 text-[#F5F3F0]/90">
      <p className="whitespace-pre-wrap">{words(intro)}</p>
      {items.some((it) => it.length) ? (
        <ul className="flex list-[square] flex-col gap-1.5 ps-4 marker:text-[#F5F3F0]/40">
          {items.map((it, i) => (it.length ? <li key={i}>{words(it)}</li> : null))}
        </ul>
      ) : null}
    </div>
  )
}

/** One question and everything the answer brings, as far as it has got. */
function Exchange({ ask, index, stage, think, words, last, onConfirm }: { ask: Ask; index: number; stage: Stage; think: number; words: number; last: boolean; onConfirm?: () => void }) {
  const reduce = useReducedMotion()
  const total = WORDS[index]
  const checks = stage === 'think' ? (think >= 3 ? 2 : think >= 2 ? 1 : 0) : 2
  const working = stage === 'think' ? (think === 0 || think >= 3 ? 'Thinking' : ask.checks[think - 1][0]) : stage === 'answer' && words === 0 ? 'Thinking' : null
  const shownWords = stage === 'think' ? 0 : stage === 'answer' ? Math.min(words, total) : total
  const card = stage !== 'think' && (stage !== 'answer' || words > total)
  const replies = last && stage !== 'think' && (stage !== 'answer' || words > total + 1)
  const anim = reduce ? {} : enter
  return (
    <>
      <motion.p {...anim} data-t={`q${index + 1}`} className="ms-auto max-w-[85%] border border-[#262626] bg-[#181818] px-3.5 py-2.5 text-xs/5 whitespace-pre-wrap text-[#F5F3F0] not-first:mt-7 not-last:mb-7">
        {ask.question}
      </motion.p>
      {ask.checks.slice(0, checks).map(([, done]) => (
        <motion.p key={done} {...anim} className="flex items-center gap-2 text-[11px] text-[#F5F3F0]/45">
          <Icon name="check" size={10.8} />
          {done}
        </motion.p>
      ))}
      {shownWords > 0 ? <Answer blocks={BLOCKS[index]} shown={shownWords} /> : null}
      {card ? <ConfirmCard id={`c${index + 1}`} card={ask.card} status={stage === 'running' ? 'running' : stage === 'done' ? 'done' : 'pending'} onConfirm={stage === 'answer' ? onConfirm : undefined} /> : null}
      {replies ? (
        <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="flex flex-wrap gap-1.5">
          {ask.replies.map((r) => (
            <span key={r} className="border border-[#262626] px-2.5 py-1.5 text-start text-[11px] text-[#F5F3F0]/80">{r}</span>
          ))}
        </motion.div>
      ) : null}
      {working ? <Working text={working} /> : null}
    </>
  )
}

/** Nothing asked yet: the metal sparkle on its own, then "Try asking". */
function EmptyState() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex min-h-0 flex-1 items-center justify-center py-6">
        <MetalSparkle size={72} />
      </div>
      <p className="mb-2.5 text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase">Try asking</p>
      <ul className="flex flex-col gap-2">
        {SUGGESTIONS.map((s) => (
          <li key={s} className="flex items-center justify-between gap-3 border border-[#262626] px-3 py-2.5 text-xs text-[#F5F3F0]/85">
            {s}
            <Icon name="arrowRight" size={10.8} className="text-[#F5F3F0]/40" />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The thread keeps its newest part in view, as the app scrolls it. */
function Thread({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    const inner = content.current
    if (!el || !inner) return
    let first = true
    const ro = new ResizeObserver(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: first || reduce ? 'auto' : 'smooth' })
      first = false
    })
    ro.observe(inner)
    return () => ro.disconnect()
  }, [reduce])
  return (
    // Stretch over the panel's padding so the thread scrolls up to the header line, as in the app.
    <div ref={box} data-t="thread" className="-mx-5 -my-6 flex min-h-0 flex-1 flex-col overflow-hidden px-5 py-6">
      <div ref={content} className="flex flex-col gap-2.5">
        {children}
      </div>
    </div>
  )
}

/** The question box: a one-line textarea that shows its last line, Send, or Stop while an answer is being written. */
function Composer({ text, focused, answering, onFocus, onSend }: { text: string; focused: boolean; answering: boolean; onFocus?: () => void; onSend?: () => void }) {
  return (
    <div className={`flex items-center gap-2 border ps-3 pe-1.5 transition-colors duration-200 ${focused ? 'border-white/30' : 'border-[#262626]'}`}>
      <div onClick={onFocus} data-t="input" className={`h-10 min-w-0 flex-1 overflow-hidden py-2.5 text-xs/5 ${onFocus ? 'cursor-text' : ''}`}>
        <div className="flex h-full flex-col justify-end">
          <p className="break-words whitespace-pre-wrap">
            {text ? <span className="text-[#F5F3F0]">{text}</span> : null}
            {focused ? <Caret /> : null}
            {text ? null : <span className="text-[#F5F3F0]/40">{PLACEHOLDER}</span>}
          </p>
        </div>
      </div>
      {answering ? (
        <span aria-label="Stop" className="inline-flex size-7 shrink-0 items-center justify-center bg-[#F5F3F0] text-[#0E0E0E]">
          <span className="size-2.5 rounded-[1px] bg-current" />
        </span>
      ) : (
        <button type="button" aria-label="Send" tabIndex={onSend ? 0 : -1} onClick={onSend} data-t="send" className={`inline-flex size-7 shrink-0 items-center justify-center bg-[#F5F3F0] text-[#0E0E0E] transition-opacity duration-200 ${text ? 'opacity-100' : 'opacity-40'} ${onSend ? 'cursor-pointer' : 'cursor-default'}`}>
          <Icon name="arrowUp" size={12.6} />
        </button>
      )}
    </div>
  )
}

/** Teloa Intelligence: the side panel, its thread and its question box, for a phase. */
function AskPanel({ phase, go }: { phase: Phase; go: (step: number) => void }) {
  const open = at(phase, 'open') && phase !== 'closed2'
  const thinking = phase === 'thinking1' || phase === 'thinking2'
  const answering = phase === 'answer1' || phase === 'answer2'
  const think = useTimeline(THINK_TIMES, thinking, phase)
  const words = useTimeline(phase === 'answer2' ? ANSWER_TIMES[1] : ANSWER_TIMES[0], answering, phase)
  const typed1 = useTyped(ASKS[0].question, { play: phase === 'typing1', ms: 36, jitter: 34, delay: 250 })
  const typed2 = useTyped(ASKS[1].question, { play: phase === 'typing2', ms: 26, jitter: 24, delay: 250 })
  const stages = [stageOf(phase, 0), stageOf(phase, 1)]
  const current = phase === 'answer2' ? 1 : 0
  const writing = thinking || (answering && words <= WORDS[current] + 1)

  const text = phase === 'typing1' ? typed1 : phase === 'typing2' ? typed2 : ''
  const focused = phase === 'open' || phase === 'typing1' || phase === 'typing2'
  const onFocus = phase === 'open' ? () => go(STEP.typing1) : phase === 'approved' ? () => go(STEP.typing2) : undefined
  const onSend = phase === 'typing1' ? () => go(STEP.thinking1) : phase === 'typing2' ? () => go(STEP.thinking2) : undefined

  return (
    <>
      <SidePanel open={open} footer={<Composer text={text} focused={focused} answering={writing} onFocus={onFocus} onSend={onSend} />}>
        {stages[0] ? (
          <Thread>
            {ASKS.map((ask, i) => {
              const stage = stages[i]
              if (!stage) return null
              const live = i === current
              return (
                <Exchange
                  key={i}
                  ask={ask}
                  index={i}
                  stage={stage}
                  think={live ? think : THINK_TIMES.length}
                  words={live ? words : ANSWER_TIMES[i].length}
                  last={i === (stages[1] ? 1 : 0)}
                  onConfirm={() => go(i === 0 ? STEP.approving : STEP.confirming)}
                />
              )
            })}
          </Thread>
        ) : (
          <EmptyState />
        )}
      </SidePanel>
      {open ? <button type="button" aria-label="Close Teloa Intelligence" onClick={() => go(STEP.closed2)} className="absolute top-[72px] right-[18px] z-40 size-[28.8px] cursor-pointer" /> : null}
    </>
  )
}

function Screen({ state, api }: { state: State; api: DemoApi }) {
  const { phase } = state
  const approved = at(phase, 'approved')
  const created = at(phase, 'created')
  const open = at(phase, 'open') && phase !== 'closed2'
  return (
    <AppShell
      surface="client"
      page="dashboard"
      askOpen={open}
      onAction={(t) => {
        if ((t === 'ask' || t === 'spark') && !open) api.go(STEP.open)
      }}
      panel={<AskPanel phase={phase} go={api.go} />}
    >
      <ClientDashboard rows={created ? [NEW_ROW, ...PROMOTED] : approved ? PROMOTED : REQUESTS} stats={approved ? STATS_AFTER : undefined} activity={approved ? ACTIVITY_AFTER : ACTIVITY} newCount={approved ? 3 : 2} />
    </AppShell>
  )
}

// ---------- steps ----------

// Measured on the 1280×800 canvas, in percent.
const ASK_BUTTON = { x: 74.5, y: 3.5 }
const INPUT = { x: 80, y: 95.4 }
const SEND = { x: 97.1, y: 95.4 }
const CLOSE = { x: 97.5, y: 10.8 }
/**
 * The camera on the panel, which takes the right 440 px. Desktop pushes in with the
 * window's right edge on the stage's edge; a phone centres on the panel itself.
 */
const PANEL = (y: number, scale = 1.75) => {
  const top = Math.min(y, 100 - 58 / scale)
  return { zoom: { scale, at: { x: 100 - 50 / scale, y: top } }, phone: { x: 82.8, y: top } }
}
/** The whole window on desktop; `x` steers the phone, which sees about 44% of the width: 42 keeps a row's title and status in view. */
const WHOLE = (x: number, y = 50) => ({ scale: 1, at: { x, y } })

const STEPS: DemoStep<State>[] = [
  {
    label: 'Kally’s dashboard: both plan slots are in use, a delivery waits for review and Holiday ad set is queued.',
    state: { phase: 'closed' },
    cursor: { x: 58, y: 50 },
    zoom: WHOLE(39.8),
    hold: 2000,
  },
  {
    label: 'Ask Teloa (⌘J) opens Teloa Intelligence beside the page, so the dashboard stays where it was.',
    state: { phase: 'open' },
    cursor: ASK_BUTTON,
    click: true,
    zoom: WHOLE(82.8),
    hold: 1700,
  },
  {
    label: 'The client asks in plain words what needs them this week.',
    state: { phase: 'typing1' },
    cursor: INPUT,
    click: true,
    ...PANEL(80, 1.9),
    hold: 2600,
  },
  {
    label: 'Each lookup shows as a line. It reads the workspace with the client’s own sign-in and permissions.',
    state: { phase: 'thinking1' },
    cursor: SEND,
    click: true,
    ...PANEL(57, 1.4),
    hold: 2300,
  },
  {
    label: 'The answer streams in. The approval comes as a card, and nothing has changed yet: it waits for a click.',
    state: { phase: 'answer1' },
    ...PANEL(50),
    hold: 3600,
  },
  {
    label: 'Approve v2 runs the same route as the Approve button on the request page, as this client.',
    state: { phase: 'approving' },
    cursor: { x: 94.2, y: 67 },
    click: true,
    ...PANEL(50),
    hold: 1200,
  },
  {
    label: 'The page behind reloads: the request is Completed, and the freed slot pulls Holiday ad set out of the queue.',
    state: { phase: 'approved' },
    cursor: { x: 64, y: 51 },
    zoom: { scale: 1.5, at: { x: 40, y: 50 } }, phone: { x: 42.2, y: 54 },
    hold: 3200,
  },
  {
    label: 'Next, an action: start a launch email for the visualizer app, in the brand’s colours.',
    state: { phase: 'typing2' },
    cursor: INPUT,
    click: true,
    ...PANEL(80, 1.9),
    hold: 3700,
  },
  {
    label: 'Before it proposes anything, it checks the free plan slots and the request types this plan offers.',
    state: { phase: 'thinking2' },
    cursor: SEND,
    click: true,
    ...PANEL(72),
    hold: 2300,
  },
  {
    label: 'The card shows what the request will say before anything is sent. Both slots are busy, so it will queue.',
    state: { phase: 'answer2' },
    ...PANEL(62),
    hold: 3400,
  },
  {
    label: 'Nothing is created until the client clicks Submit request. Then it posts the app’s own New request form.',
    state: { phase: 'confirming' },
    cursor: { x: 93.3, y: 79.7 },
    click: true,
    ...PANEL(62),
    hold: 1200,
  },
  {
    label: 'The card confirms it, and the new request is already in the table behind, marked Queued.',
    state: { phase: 'created' },
    cursor: { x: 61, y: 48.6 },
    zoom: { scale: 1.2, at: { x: 59, y: 60 } }, phone: { x: 39.8, y: 54 },
    hold: 3000,
  },
  {
    label: 'Close the panel: the dashboard already shows both changes, and the client never left the page.',
    state: { phase: 'closed2' },
    cursor: CLOSE,
    click: true,
    zoom: WHOLE(42.2),
    hold: 1800,
  },
  {
    label: 'Recent activity says a slot opened for Holiday ad set; Visualizer launch email waits in the queue.',
    state: { phase: 'closed2' },
    cursor: { x: 64, y: 49 },
    zoom: { scale: 1.22, at: { x: 59, y: 54 } }, phone: { x: 77, y: 58 },
    hold: 2800,
  },
]

export default function TeloaAskDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Ask Teloa: the workspace answers back"
      frame="browser"
      canvas={{ w: 1280, h: 800 }}
      url="app.teloa.xyz/dashboard"
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
