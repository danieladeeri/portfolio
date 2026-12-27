'use client'

/* eslint-disable @next/next/no-img-element -- the gallery's own small empty-state drawing inside the scaled demo canvas */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

import { geist, serif } from './fonts'
import { DemoStage, type DemoApi, type DemoStep } from './stage'
import { AppShell, Caret, Chip, DayDivider, FileCard, Icon, Num, StatusTag, TeloaRoot, useTyped, WORKSPACE, type Surface } from './teloa-ui'

/*
 * File comments in Teloa, and the rules behind them:
 * - a click on an image or a PDF page drops a numbered pin (x/y in percent,
 *   plus the page); a video comment keeps the second the video was at;
 * - the team's replies arrive live under the comment (Reverb);
 * - comments on delivered work reach the worker by themselves, but files sent
 *   in the client's chat stay with the admin until "Share all with worker",
 *   which is one-way and posts the file into the worker's internal thread;
 * - the worker reads them with the client's name marked "(client)", and
 *   can't reply or resolve.
 */

// ---------- the script ----------

const PHASES = ['image', 'pin', 'typing', 'sent', 'pdf', 'page2', 'pdfPin', 'pdfSent', 'video', 'videoTyping', 'videoSent', 'admin', 'shared', 'workerThread', 'worker'] as const
type Phase = (typeof PHASES)[number]
type State = { phase: Phase }
const STEP = Object.fromEntries(PHASES.map((p, i) => [p, i])) as Record<Phase, number>
const reached = (phase: Phase, from: Phase) => STEP[phase] >= STEP[from]

// ---------- geometry (canvas px; the app's 1rem is 14.4px) ----------

const CW = 1280
const CH = 800
const ASIDE_W = 345.6 // w-96
const VIEW_W = CW - ASIDE_W
const HEAD_H = 50.4 // h-14
const STRIP_H = 79 // h-[79px]
const PAD = 28.8 // p-8
const BOX_W = VIEW_W - PAD * 2
const BOX_H = CH - HEAD_H - STRIP_H - PAD * 2
const MEDIA_H = 576 // max-h-[72vh] on an 800px window
const IMG = { w: 864, h: 576 }
const IMG_X = PAD + (BOX_W - IMG.w) / 2
const IMG_Y = HEAD_H + PAD + (BOX_H - IMG.h) / 2
const PDF_W = Math.min(BOX_W, 806.4) // max-w-4xl
const PAGE = { w: 612, h: 792 } // a Letter page at scale 1
const PAGE_X = PAD + (BOX_W - PAGE.w) / 2
const PDF_Y = HEAD_H + PAD + (BOX_H - MEDIA_H) / 2
const PAGE_GAP = 21.6 // space-y-6
const PAGE_STEP = PAGE.h + 7.2 + 15 + PAGE_GAP // page, "Page N" line, gap
const PDF_CONTENT = 21.6 * 2 + PAGE_STEP * 4 - PAGE_GAP
const VIDEO = { w: BOX_W, h: (BOX_W * 9) / 16 }
const VIDEO_LENGTH = 24

const pct = (x: number, y: number) => ({ x: (x / CW) * 100, y: (y / CH) * 100 })
const onImage = (px: number, py: number) => pct(IMG_X + (px / 100) * IMG.w, IMG_Y + (py / 100) * IMG.h)
const onPage2 = (px: number, py: number) => pct(PAGE_X + (px / 100) * PAGE.w, PDF_Y + 1 + (py / 100) * PAGE.h)

const SEND = pct(1244.8, 765.8)
const INPUT = pct(1070, 765.8)
const NEXT_PAGE = pct(1254.8, 726.2)
const NEXT_FILE = pct(833.6, 25.2)
const THUMB_PDF = pct(467.2, 760.5)
const SHARE = pct(1126, 37)
const WORKER_FILE = pct(957, 460)

const EASE_OUT = [0.22, 1, 0.36, 1] as const

// ---------- copy and sample data ----------

const CLIENT = WORKSPACE.user.name
const TEAM = 'Teloa Admin'
const SENT_ON = '12/5/2026'
const SHARED_NOTE = (file: string) => `Admin shared an attachment with comments from client thread: ${file}`

type FileKey = 'image' | 'pdf' | 'video'
const FILES: Record<FileKey, { name: string; size: string }> = {
  image: { name: 'spring-launch-direction.png', size: '2.4 MB' },
  pdf: { name: 'spring-launch-copy.pdf', size: '1.1 MB' },
  video: { name: 'spring-launch-teaser.mp4', size: '8.6 MB' },
}
const ORDER: FileKey[] = ['image', 'pdf', 'video']

type Reply = { author: string; time: string; text: string }
type Comment = { id: string; author: string; time: string; text: string; at?: [number, number]; page?: number; video?: boolean; resolved?: boolean; reply?: Reply }

const IMAGE_COMMENTS: Comment[] = [
  { id: 'logo', author: CLIENT, time: 'Yesterday', text: 'Logo size looks right now, thanks.', at: [16, 5.6], resolved: true },
  { id: 'photo', author: CLIENT, time: '10:40 AM', text: 'Can the photo sit a little lower?', at: [67, 52] },
]
const HEADLINE: Comment = {
  id: 'headline',
  author: CLIENT,
  time: '10:44 AM',
  text: 'Bigger headline?',
  at: [23, 31],
  reply: { author: TEAM, time: '10:51 AM', text: 'Yes. We will make it bigger in the next version.' },
}
const INTRO: Comment = { id: 'intro', author: CLIENT, time: '10:46 AM', text: 'Can this intro be shorter?', at: [34, 24], page: 2 }
const LOGO_SOONER: Comment = { id: 'sooner', author: CLIENT, time: '10:47 AM', text: 'Can the logo come in sooner?', video: true }

/** Where the video starts if a visitor jumps straight to a step. */
const VIDEO_FROM: Partial<Record<Phase, number>> = { video: 0, videoTyping: 3, videoSent: 6 }

type Draft = { id: string; n: number; at: [number, number]; text: string }

/** Everything the screen shows for a phase. */
function view(phase: Phase) {
  const surface: Surface = reached(phase, 'workerThread') ? 'worker' : reached(phase, 'admin') ? 'admin' : 'client'
  const file: FileKey = ['pdf', 'page2', 'pdfPin', 'pdfSent'].includes(phase) ? 'pdf' : ['video', 'videoTyping', 'videoSent'].includes(phase) ? 'video' : 'image'
  const comments =
    file === 'image' ? (reached(phase, 'sent') ? [...IMAGE_COMMENTS, HEADLINE] : IMAGE_COMMENTS) : file === 'pdf' ? (phase === 'pdfSent' ? [INTRO] : []) : phase === 'videoSent' ? [LOGO_SOONER] : []
  const draft: Draft | null =
    phase === 'pin' || phase === 'typing' ? { id: HEADLINE.id, n: 3, at: HEADLINE.at!, text: HEADLINE.text } : phase === 'pdfPin' ? { id: INTRO.id, n: 1, at: INTRO.at!, text: INTRO.text } : null
  // The box takes focus with the pin (autoFocus); the words come a beat later.
  const typing = phase === 'pin' ? '' : (draft?.text ?? (phase === 'videoTyping' ? LOGO_SOONER.text : ''))
  const fresh = phase === 'sent' ? HEADLINE.id : phase === 'pdfSent' ? INTRO.id : phase === 'videoSent' ? LOGO_SOONER.id : null
  return { surface, file, comments, draft, typing, fresh, page: phase === 'pdf' ? 1 : 2, shared: reached(phase, 'shared') }
}

// ---------- a small clock for the video, shared by the player and the card that stamps its time ----------

type Clock = { running: boolean; value: number; start: (from: number) => void; stop: () => void; subscribe: (f: () => void) => () => void; read: () => number }

function makeClock(): Clock {
  let timer: ReturnType<typeof setInterval> | undefined
  const subs = new Set<() => void>()
  const clock: Clock = {
    running: false,
    value: 0,
    start(from) {
      if (clock.running) return
      const t0 = performance.now()
      clock.running = true
      clock.value = from
      timer = setInterval(() => {
        clock.value = (from + (performance.now() - t0) / 1000) % VIDEO_LENGTH
        subs.forEach((f) => f())
      }, 100)
    },
    stop() {
      clock.running = false
      clearInterval(timer)
    },
    subscribe(f) {
      subs.add(f)
      return () => subs.delete(f)
    },
    read: () => clock.value,
  }
  return clock
}

const stamp = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`

// ---------- icons the kit doesn't carry (lucide, as the gallery imports them) ----------

const EXTRA = {
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  reply: 'M9 17l-5-5 5-5M20 18v-2a4 4 0 0 0-4-4H4',
  video: 'm16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
  maximize2: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  volume: 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298zM16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728',
}

function Glyph({ name, size = 12.6, className = '', strokeWidth = 2 }: { name: keyof typeof EXTRA; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={EXTRA[name]} />
    </svg>
  )
}

function PlayGlyph({ size, playing = false }: { size: number; playing?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {playing ? (
        <>
          <rect x="14" y="4" width="4" height="16" rx="1" />
          <rect x="6" y="4" width="4" height="16" rx="1" />
        </>
      ) : (
        <polygon points="6 3 20 12 6 21 6 3" />
      )}
    </svg>
  )
}

// ---------- the work being commented on ----------

const INK = '#1F3B2D'
const bar = (w: number, top: number, left: number, opacity = 0.2, h = 6) => (
  <span className="absolute rounded-[3px]" style={{ width: w, height: h, top, left, background: INK, opacity }} />
)

/** The landing page direction Teloa shared, drawn as the PNG it would be (3:2). */
function LandingMock() {
  return (
    <div className={`${geist.className} relative overflow-hidden`} style={{ width: IMG.w, height: IMG.h, background: '#F3EEE4', letterSpacing: '-0.01em', lineHeight: 1.2 }}>
      <span className="absolute flex items-center gap-2" style={{ left: 40, top: 22 }}>
        <span style={{ width: 18, height: 18, borderRadius: 6, background: INK }} />
        <span style={{ fontSize: 19, fontWeight: 600, color: INK }}>kally</span>
      </span>
      {[44, 52, 40, 48].map((w, i) => (
        <span key={i}>{bar(w, 29, 330 + i * 76, 0.22)}</span>
      ))}
      <span className="absolute inline-flex items-center" style={{ right: 40, top: 16, height: 30, padding: '0 16px', borderRadius: 15, background: INK, color: '#F3EEE4', fontSize: 12, fontWeight: 500 }}>
        Sign up
      </span>

      {/* the hero sits on a dark band */}
      <span className="absolute" style={{ left: 24, right: 24, top: 70, height: 340, borderRadius: 24, background: INK }} />
      <span className="absolute" style={{ left: 56, top: 128, fontSize: 11, letterSpacing: '0.14em', fontWeight: 600, color: '#F6C453' }}>NEW FOR SPRING</span>
      <span className={`${serif.className} absolute whitespace-nowrap`} style={{ left: 54, top: 150, fontSize: 54, lineHeight: 1, color: '#F3EEE4', letterSpacing: '-0.01em' }}>
        Hello, spring.
      </span>
      {[300, 248].map((w, i) => (
        <span key={w} className="absolute rounded-[3px]" style={{ left: 56, top: 224 + i * 16, width: w, height: 6, background: '#F3EEE4', opacity: 0.28 }} />
      ))}
      <span className="absolute flex gap-3" style={{ left: 56, top: 272 }}>
        <span className="inline-flex items-center" style={{ height: 38, padding: '0 18px', borderRadius: 19, background: '#F3EEE4', color: INK, fontSize: 12, fontWeight: 500 }}>
          Shop the range
        </span>
        <span className="inline-flex items-center" style={{ height: 38, padding: '0 18px', borderRadius: 19, border: '1px solid rgba(243,238,228,0.35)', color: '#F3EEE4', fontSize: 12, fontWeight: 500 }}>
          Learn more
        </span>
      </span>

      <div className="absolute overflow-hidden" style={{ left: 476, top: 92, width: 332, height: 300, borderRadius: 22, background: 'linear-gradient(160deg, #D9EAD0 0%, #A6CB9A 100%)' }}>
        <span className="absolute rounded-full" style={{ left: 214, top: 38, width: 78, height: 78, background: '#F6C453' }} />
        <span className="absolute" style={{ left: 20, top: 74, width: 128, height: 44, borderRadius: '50%', background: '#7DB273', transform: 'rotate(-24deg)' }} />
        <span className="absolute" style={{ left: 66, top: 126, width: 72, height: 22, borderRadius: 8, background: '#C96A43' }} />
        <span className="absolute" style={{ left: 56, top: 142, width: 92, height: 136, borderRadius: 24, background: '#EE8A5E' }} />
        <span className="absolute rounded-full" style={{ left: 150, top: 186, width: 98, height: 98, background: '#FBF7F0' }} />
        <span className="absolute" style={{ left: 254, top: 132, width: 46, height: 150, borderRadius: 23, background: '#2F5A44' }} />
      </div>

      {[56, 316, 576].map((left, i) => (
        <div key={left} className="absolute" style={{ left, top: 428, width: 232, height: 112, borderRadius: 16, background: '#FBF8F2', border: '1px solid rgba(31,59,45,0.08)' }}>
          <span className="absolute" style={{ left: 18, top: 18, width: 30, height: 30, borderRadius: 9, background: ['#EE8A5E', '#7DB273', '#F6C453'][i] }} />
          {bar(118, 62, 18, 0.7, 8)}
          {bar(176, 80, 18, 0.18, 5)}
          {bar(138, 92, 18, 0.18, 5)}
        </div>
      ))}
    </div>
  )
}

/** Draws the mock at a smaller size, covering a w×h box. */
function Cover({ w, h }: { w: number; h: number }) {
  const k = Math.max(w / IMG.w, h / IMG.h)
  return (
    <div className="relative overflow-hidden" style={{ width: w, height: h }}>
      <div className="absolute" style={{ left: (w - IMG.w * k) / 2, top: (h - IMG.h * k) / 2, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        <LandingMock />
      </div>
    </div>
  )
}

/** One page of the copy deck (a Letter page, as react-pdf draws it at 100%). */
function PdfPage({ n }: { n: number }) {
  const lines = (top: number, widths: number[], gap = 18) => widths.map((w, i) => <span key={i} className="absolute h-[6px] rounded-[1px] bg-black/[0.13]" style={{ left: 72, top: top + i * gap, width: w }} />)
  const head = (top: number, eyebrow: string, title: string) => (
    <>
      <span className="absolute text-[9px] font-medium tracking-[0.12em] text-black/40 uppercase" style={{ left: 72, top }}>{eyebrow}</span>
      <span className="absolute text-[18px] font-semibold text-black/85" style={{ left: 72, top: top + 18 }}>{title}</span>
    </>
  )
  return (
    <div className={`${geist.className} relative bg-white`} style={{ width: PAGE.w, height: PAGE.h, letterSpacing: '-0.01em', lineHeight: 1.2 }}>
      {n === 1 ? (
        <>
          <span className="absolute text-[9px] font-medium tracking-[0.12em] text-black/40 uppercase" style={{ left: 72, top: 72 }}>Kally · spring launch</span>
          <span className="absolute text-[26px] font-semibold text-black/90" style={{ left: 72, top: 92 }}>Spring launch page</span>
          <span className="absolute text-[12px] text-black/50" style={{ left: 72, top: 130 }}>Page copy, first draft</span>
          <span className="absolute h-px bg-black/10" style={{ left: 72, right: 72, top: 168 }} />
          {head(196, 'Section 1', 'Hero')}
          {lines(250, [430, 452, 300])}
          {head(332, '', 'Buttons')}
          {lines(386, [180, 150])}
          {lines(450, [468, 440, 462, 410, 452, 260])}
        </>
      ) : n === 2 ? (
        <>
          {head(72, 'Section 2', 'Intro')}
          {lines(130, [468, 452, 470, 430, 300])}
          {head(250, 'Section 3', 'Features')}
          {[0, 1, 2].map((i) => (
            <span key={i}>
              <span className="absolute size-[10px] bg-black/20" style={{ left: 72, top: 306 + i * 70 }} />
              <span className="absolute h-[7px] rounded-[1px] bg-black/40" style={{ left: 92, top: 307 + i * 70, width: [150, 128, 168][i] }} />
              <span className="absolute h-[6px] rounded-[1px] bg-black/[0.13]" style={{ left: 92, top: 326 + i * 70, width: [380, 400, 352][i] }} />
            </span>
          ))}
          {lines(540, [468, 446, 460, 220])}
        </>
      ) : (
        <>
          {head(72, `Section ${n + 1}`, n === 3 ? 'Sign-up' : 'Notes')}
          {lines(130, [468, 452, 470, 430, 300, 460, 448, 210])}
          {lines(320, [440, 462, 410, 300])}
        </>
      )}
      <span className="absolute text-[9px] text-black/35" style={{ right: 72, bottom: 36 }}>{n} / 4</span>
    </div>
  )
}

/** The teaser: the direction coming to life, timed by the clock. */
function VideoScene({ t }: { t: number }) {
  const on = (from: number) => t >= from
  const ease = 'transform 800ms cubic-bezier(0.22,1,0.36,1), opacity 600ms ease'
  const sunY = 300 - Math.min(1, t / 3) * 190
  return (
    <div className={`${geist.className} absolute inset-0 overflow-hidden`} style={{ background: INK }}>
      <span className="absolute rounded-full" style={{ left: 600, top: sunY, width: 96, height: 96, background: '#F6C453', transition: 'top 120ms linear' }} />
      <span className={`${serif.className} absolute whitespace-nowrap`} style={{ left: 76, top: 150, fontSize: 66, lineHeight: 1, color: '#F3EEE4', opacity: on(1.2) ? 1 : 0, transform: on(1.2) ? 'none' : 'translateY(18px)', transition: ease }}>
        Hello, spring.
      </span>
      {[0, 1].map((i) => (
        <span key={i} className="absolute rounded-[3px] bg-[#F3EEE4]" style={{ left: 80, top: 240 + i * 18, width: [320, 260][i], height: 7, opacity: on(2 + i * 0.3) ? 0.3 : 0, transition: ease }} />
      ))}
      {[
        { left: 560, top: 268, w: 96, h: 150, r: 26, c: '#EE8A5E', at: 3.4 },
        { left: 664, top: 316, w: 104, h: 104, r: 52, c: '#FBF7F0', at: 3.8 },
        { left: 778, top: 252, w: 50, h: 166, r: 25, c: '#A6CB9A', at: 4.2 },
      ].map((s) => (
        <span key={s.left} className="absolute" style={{ left: s.left, top: s.top, width: s.w, height: s.h, borderRadius: s.r, background: s.c, opacity: on(s.at) ? 1 : 0, transform: on(s.at) ? 'none' : 'translateY(60px)', transition: ease }} />
      ))}
      <span className="absolute flex items-center gap-2" style={{ left: 80, top: 360, opacity: on(9) ? 1 : 0, transition: ease }}>
        <span style={{ width: 22, height: 22, borderRadius: 7, background: '#F3EEE4' }} />
        <span style={{ fontSize: 24, fontWeight: 600, color: '#F3EEE4' }}>kally</span>
      </span>
    </div>
  )
}

function VideoPlayer({ clock, from, children }: { clock: Clock; from: number; children?: ReactNode }) {
  const reduce = useReducedMotion()
  const start = useRef(from)
  useEffect(() => {
    if (reduce) return
    clock.start(start.current)
    return () => clock.stop()
  }, [clock, reduce])
  const live = useSyncExternalStore(clock.subscribe, clock.read, clock.read)
  const t = clock.running ? live : from
  return (
    <div className="relative" style={{ width: VIDEO.w, height: VIDEO.h }}>
      <VideoScene t={t} />
      {/* the browser's own controls (the app uses <video controls>) */}
      <div className="absolute inset-x-0 bottom-0 flex h-12 items-center gap-3 px-4 text-white" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.55))' }}>
        <PlayGlyph size={15} playing={!reduce} />
        <span className="text-[11px] tabular-nums">
          {stamp(t)} / {stamp(VIDEO_LENGTH)}
        </span>
        <span className="relative h-[3px] flex-1 bg-white/30">
          <span className="absolute inset-y-0 left-0 bg-white" style={{ width: `${(t / VIDEO_LENGTH) * 100}%`, transition: 'width 100ms linear' }} />
          <span className="absolute top-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${(t / VIDEO_LENGTH) * 100}%`, transition: 'left 100ms linear' }} />
        </span>
        <Glyph name="volume" size={15} />
        <Glyph name="maximize2" size={14} />
      </div>
      {children}
    </div>
  )
}

// ---------- gallery parts ----------

/** Grows open from nothing, as new comments and replies do. */
function Grow({ animate = true, className = '', children }: { animate?: boolean; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(!animate)
  useEffect(() => {
    if (open) return
    const t = setTimeout(() => setOpen(true), 30)
    return () => clearTimeout(t)
  }, [open])
  const shown = open || !!reduce
  return (
    <div className={className} style={{ display: 'grid', gridTemplateRows: shown ? '1fr' : '0fr', opacity: shown ? 1 : 0, transition: 'grid-template-rows 500ms cubic-bezier(0.22,1,0.36,1), opacity 400ms ease' }}>
      <div style={{ minHeight: 0, overflow: 'hidden' }}>{children}</div>
    </div>
  )
}

/** A square pin on the file: light while open, dark once resolved, outlined while being written. */
function Pin({ at, n, resolved, draft, pop }: { at: [number, number]; n: number; resolved?: boolean; draft?: boolean; pop?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${at[0]}%`, top: `${at[1]}%` }}>
      <motion.span
        initial={draft && !reduce ? { scale: 0.3, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 24 }}
        className={`inline-flex size-[26px] items-center justify-center border text-[10px] font-medium transition-colors duration-300 ${draft ? 'border-[#F5F3F0]/80 bg-[#0E0E0E] text-[#F5F3F0]' : resolved ? 'border-[#181818] bg-[#2A2A2A] text-[#F5F3F0]/60' : 'border-[#181818] bg-[#F5F3F0] text-[#181818]'}`}
      >
        {n}
      </motion.span>
      {pop && !reduce ? (
        <motion.span className="absolute inset-0 border border-[#F5F3F0]" initial={{ opacity: 0.9, scale: 1 }} animate={{ opacity: 0, scale: 2.1 }} transition={{ duration: 0.8, ease: EASE_OUT }} />
      ) : null}
    </span>
  )
}

const cardPin = (resolved?: boolean, draft?: boolean) =>
  `inline-flex size-[18px] shrink-0 items-center justify-center text-[9px] font-medium ${draft ? 'border border-[#F5F3F0]/80 bg-[#0E0E0E] text-[#F5F3F0]' : resolved ? 'bg-[#2A2A2A] text-[#F5F3F0]/60' : 'bg-[#F5F3F0] text-[#181818]'}`

const viewerButton = 'inline-flex size-8 shrink-0 items-center justify-center border border-[#262626] text-[#F5F3F0]'
const smallStep = 'inline-flex size-6 items-center justify-center border border-[#262626] text-[#F5F3F0]/70'

function CommentCard({ c, n, role, lateReply, clock }: { c: Comment; n: number; role: Surface; lateReply?: boolean; clock?: Clock }) {
  const [replyIn, setReplyIn] = useState(!lateReply)
  // A video comment keeps the second the video was at when it was sent (the
  // player's clock; a visitor who jumps here sees the player start there too).
  const [stampAt] = useState(() => (clock?.running ? clock.value : (VIDEO_FROM.videoSent ?? 0)))
  useEffect(() => {
    if (replyIn) return
    const t = setTimeout(() => setReplyIn(true), 1400)
    return () => clearTimeout(t)
  }, [replyIn])
  // Workers see which comments are the client's (displayCommentAuthor).
  const author = (name: string) => (role === 'worker' && name !== TEAM ? `${name} (client)` : name)
  const reduce = useReducedMotion()
  const reply = c.reply && (replyIn || reduce) ? c.reply : null
  return (
    <div className="grid gap-2 border border-[#262626] bg-[#141414] p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {c.video ? <span className="inline-flex h-[18px] shrink-0 items-center border border-[#262626] px-1.5 text-[10px] font-medium">{stamp(stampAt)}</span> : <span className={cardPin(c.resolved)}>{n}</span>}
          <span className="truncate text-xs font-medium text-[#F5F3F0]/90">{author(c.author)}</span>
          <span className="shrink-0 text-[10px] text-[#F5F3F0]/35">
            {c.time}
            {c.page ? ` · Page ${c.page}` : ''}
          </span>
        </div>
        {c.resolved ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[#F5F3F0]/45">
            <Icon name="check" size={11} className="text-[#4ADE80]" />
            Resolved
          </span>
        ) : null}
      </div>
      <p className={`text-xs/[18px] ${c.resolved ? 'text-[#F5F3F0]/50' : 'text-[#F5F3F0]/85'}`}>{c.text}</p>
      {reply ? (
        <Grow animate={!!lateReply} className="-mx-3">
          <div className="grid gap-1 border-t border-[#1F1F1F] bg-[#0E0E0E]/60 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-[#F5F3F0]/85">{author(reply.author)}</span>
              <span className="text-[10px] text-[#F5F3F0]/35">{reply.time}</span>
            </div>
            <p className="text-xs/[18px] text-[#F5F3F0]/75">{reply.text}</p>
          </div>
        </Grow>
      ) : null}
      {role !== 'worker' ? (
        <div className="-mx-3 mt-0.5 flex items-center justify-between gap-4 border-t border-[#1F1F1F] px-3 pt-2.5 text-[11px] text-[#F5F3F0]/60">
          <span className="inline-flex items-center gap-[5px]">
            <Glyph name="reply" size={10.8} />
            Reply
            {reply ? <span className="text-[#F5F3F0]/35">· 1</span> : null}
          </span>
          {!c.resolved ? (
            <span className="inline-flex items-center gap-[5px]">
              <Icon name="check" size={10.8} />
              Resolve
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function ShareButton({ shared, onClick }: { shared: boolean; onClick?: () => void }) {
  const reduce = useReducedMotion()
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={onClick ? 0 : -1}
      className={`inline-flex h-[26px] items-center gap-1.5 border border-white/15 bg-[#0E0E0E] px-2.5 text-[10px] font-medium transition-colors duration-300 ${shared ? 'text-[#F5F3F0]/60' : 'text-[#F5F3F0]'} ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {shared ? (
        <svg width={10.8} height={10.8} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <motion.path d="M20 6 9 17l-5-5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: EASE_OUT }} />
        </svg>
      ) : (
        <Glyph name="share" size={10.8} />
      )}
      {shared ? 'Shared with worker' : 'Share all with worker'}
    </button>
  )
}

const SURFACE_NAME: Record<Surface, string> = { client: 'Client app', admin: 'Admin app', worker: 'Worker app' }

type GalleryProps = {
  role: Surface
  phase: Phase
  clock: Clock
  go: (p: Phase) => (() => void) | undefined
}

/** The lightbox: file and pins on the left, the file's comments on the right. */
function Gallery({ role, phase, clock, go }: GalleryProps) {
  const reduce = useReducedMotion()
  const { file, comments, draft, typing, fresh, page, shared } = view(phase)
  const typed = useTyped(typing, { play: !!typing, ms: 55, jitter: 40 })
  const items = role === 'worker' ? (['image'] as FileKey[]) : ORDER
  const index = items.indexOf(file)
  const canComment = role !== 'worker'
  const focused = !!draft || phase === 'videoTyping'
  const caption = `${role === 'admin' ? 'You' : TEAM} · ${SENT_ON}`
  const pins = [...comments.filter((c) => c.at && (file !== 'pdf' || c.page === page)).map((c, i) => ({ id: c.id, n: i + 1, at: c.at!, resolved: c.resolved, draft: false })), ...(draft ? [{ id: draft.id, n: draft.n, at: draft.at, resolved: false, draft: true }] : [])]
  const open = comments.filter((c) => !c.resolved).length
  const fileFor = (k: FileKey) => (k === 'image' ? (reached(phase, 'sent') ? 'sent' : 'image') : k === 'pdf' ? 'pdf' : 'video')
  const sendTo = phase === 'typing' ? 'sent' : phase === 'pdfPin' ? 'pdfSent' : phase === 'videoTyping' ? 'videoSent' : null
  const videoFrom = VIDEO_FROM[phase] ?? 0

  return (
    <div className="absolute inset-0 flex bg-[#0A0A0A]">
      {/* viewer */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#262626] ps-5 pe-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {file === 'image' ? <Icon name="image" size={14.4} strokeWidth={1.5} className="opacity-80" /> : file === 'video' ? <Glyph name="video" size={14.4} strokeWidth={1.5} className="opacity-80" /> : <Icon name="fileText" size={14.4} strokeWidth={1.5} className="opacity-80" />}
            <div className="grid min-w-0 gap-0.5">
              <span className="truncate text-[13px] font-medium">{FILES[file].name}</span>
              <span className="truncate text-[10px] text-[#F5F3F0]/45">{caption}</span>
            </div>
          </div>
          <span className="pointer-events-none absolute top-1/2 left-[384px] -translate-x-1/2 -translate-y-1/2">
            <Chip>{SURFACE_NAME[role]}</Chip>
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <span className={viewerButton}>
              <Icon name="zoomOut" size={12.6} />
            </span>
            <span className="w-9 text-center text-[11px] text-[#F5F3F0]/50">100%</span>
            <span className={viewerButton}>
              <Icon name="zoomIn" size={12.6} />
            </span>
            <span className={viewerButton}>
              <Glyph name="maximize2" />
            </span>
            <span aria-hidden className="mx-1 h-5 w-px bg-[#373737]" />
            <span className="me-1 text-[11px] text-[#F5F3F0]/50">
              {index + 1} of {items.length}
            </span>
            <span onClick={index > 0 ? go(fileFor(items[index - 1])) : undefined} className={`${viewerButton} ${index === 0 ? 'opacity-30' : 'cursor-pointer'}`}>
              <Icon name="chevronLeft" size={12.6} />
            </span>
            <span onClick={index < items.length - 1 ? go(fileFor(items[index + 1])) : undefined} className={`${viewerButton} ${index === items.length - 1 ? 'opacity-30' : 'cursor-pointer'}`}>
              <Icon name="chevronRight" size={12.6} />
            </span>
            <span className={viewerButton}>
              <Glyph name="download" />
            </span>
            <span onClick={role === 'worker' ? go('workerThread') : undefined} className={`${viewerButton} ${role === 'worker' ? 'cursor-pointer' : ''}`}>
              <Icon name="x" size={12.6} />
            </span>
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1 bg-[#0A0A0A] p-8">
          <AnimatePresence initial={false} mode="wait">
            <motion.div key={file} className="m-auto flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }}>
              {file === 'image' ? (
                <div onClick={canComment && phase === 'image' ? go('pin') : undefined} className={`relative ${canComment && phase === 'image' ? 'cursor-crosshair' : ''}`} style={{ width: IMG.w, height: IMG.h }}>
                  <LandingMock />
                  <span className="pointer-events-none absolute inset-0 border border-[#F5F3F0]/5" />
                  {pins.map((p) => (
                    <Pin key={p.id} at={p.at} n={p.n} resolved={p.resolved} draft={p.draft} pop={!p.draft && fresh === p.id} />
                  ))}
                </div>
              ) : file === 'pdf' ? (
                <div className="relative overflow-hidden border border-[#262626] bg-[#141414]" style={{ width: PDF_W, height: MEDIA_H }}>
                  <motion.div className="flex flex-col items-center p-6" initial={false} animate={{ y: page === 2 ? -(21.6 + PAGE_STEP) : 0 }} transition={reduce ? { duration: 0 } : { duration: 0.75, ease: [0.45, 0, 0.2, 1] }}>
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="flex flex-col items-center" style={{ marginTop: n > 1 ? PAGE_GAP : 0 }}>
                        <div onClick={n === 2 && phase === 'page2' ? go('pdfPin') : undefined} className={`relative ${n === 2 && phase === 'page2' ? 'cursor-crosshair' : ''}`}>
                          <PdfPage n={n} />
                          {n === page ? pins.map((p) => <Pin key={p.id} at={p.at} n={p.n} draft={p.draft} pop={!p.draft && fresh === p.id} />) : null}
                        </div>
                        <p className="mt-2 text-[10px] text-white/40">Page {n}</p>
                      </div>
                    ))}
                  </motion.div>
                  {/* teloa-scrollbar: 6px, square #373737 thumb */}
                  <motion.span
                    className="absolute right-0 w-[6px] bg-[#373737]"
                    style={{ height: ((MEDIA_H - 2) / PDF_CONTENT) * (MEDIA_H - 2), top: 0 }}
                    initial={false}
                    animate={{ y: page === 2 ? ((21.6 + PAGE_STEP) / (PDF_CONTENT - MEDIA_H + 2)) * (MEDIA_H - 2 - ((MEDIA_H - 2) / PDF_CONTENT) * (MEDIA_H - 2)) : 0 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.75, ease: [0.45, 0, 0.2, 1] }}
                  />
                </div>
              ) : (
                <VideoPlayer clock={clock} from={videoFrom}>
                  {comments.map((c, i) => (
                    <Pin key={c.id} at={[50, 50]} n={i + 1} pop={fresh === c.id} />
                  ))}
                </VideoPlayer>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* the files in this thread */}
        <div className="flex h-[79px] shrink-0 items-center justify-center gap-2 border-t border-[#262626] px-5">
          {items.map((k) => (
            <span key={k} onClick={k !== file ? go(fileFor(k)) : undefined} className={`flex shrink-0 border p-0.5 transition-opacity duration-300 ${k === file ? 'border-[#F5F3F0]/60' : 'cursor-pointer border-[#262626] opacity-60'}`}>
              {k === 'image' ? (
                <Cover w={72} h={43.2} />
              ) : (
                <span className="flex h-12 w-[72px] items-center justify-center bg-[#181818] text-[9px] font-medium text-[#F5F3F0]/70 uppercase">
                  {k === 'video' ? (
                    <span className="flex size-5 items-center justify-center border border-[#F5F3F0]/60">
                      <PlayGlyph size={9} />
                    </span>
                  ) : (
                    'pdf'
                  )}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* comments */}
      <aside className="flex w-96 shrink-0 flex-col border-s border-[#262626] bg-[#0E0E0E]">
        <div className="grid shrink-0 gap-3.5 border-b border-[#262626] px-5 pt-[18px] pb-4">
          <div className="flex min-h-[26px] items-center justify-between gap-3">
            <h3 className="flex items-baseline gap-2 text-base/[21px] font-medium">
              Comments
              <span className="text-xs font-normal text-[#F5F3F0]/40">
                <Num value={comments.length} />
              </span>
            </h3>
            {role === 'admin' && comments.length > 0 ? <ShareButton shared={shared} onClick={shared ? undefined : go('shared')} /> : null}
          </div>
          <div className="flex">
            {(
              [
                ['All', comments.length],
                ['Unresolved', open],
                ['Resolved', comments.length - open],
              ] as const
            ).map(([label, count], i) => (
              <span key={label} className={`inline-flex h-7 items-center gap-1.5 border border-[#262626] px-2.5 text-[11px] ${i ? '-ms-px' : ''} ${i === 0 ? 'bg-white/[0.06] font-medium text-[#F5F3F0]' : 'text-[#F5F3F0]/60'}`}>
                {label}
                <span className="text-[10px] font-normal text-[#F5F3F0]/40">
                  <Num value={count} />
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-4">
          {comments.length === 0 ? (
            <div className="m-auto grid max-w-[240px] justify-items-center gap-1.5 text-center">
              <img src="/demos/teloa/comments-empty.svg" alt="" aria-hidden className="mb-3 h-[112px] w-[176px]" />
              <p className="text-xs font-medium text-[#F5F3F0]/80">No comments yet</p>
              <p className="text-[11px]/4 text-[#F5F3F0]/45">Comments on this file will show here.</p>
            </div>
          ) : (
            comments.map((c, i) => (
              <Grow key={c.id} animate={fresh === c.id}>
                <CommentCard c={c} n={i + 1} role={role} lateReply={phase === 'sent' && c.id === HEADLINE.id} clock={c.video ? clock : undefined} />
              </Grow>
            ))
          )}
        </div>

        {role === 'worker' ? (
          <div className="grid shrink-0 gap-1 border-t border-[#262626] px-4 py-4">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#F5F3F0]/90">
              <Icon name="check" size={10.8} />
              From the client and your admin
            </p>
            <p className="text-[10px] text-[#F5F3F0]/45">Read only. Ask questions in the internal thread.</p>
          </div>
        ) : (
          <div className="grid shrink-0 gap-2.5 border-t border-[#262626] p-4">
            {draft || file !== 'image' ? (
              <div className="flex min-h-6 items-center gap-2 text-[11px] text-[#F5F3F0]/50">
                {draft ? (
                  <>
                    <span className={cardPin(false, true)}>{draft.n}</span>
                    {`Commenting on spot ${draft.n}`}
                    <span onClick={go(phase === 'pdfPin' ? 'page2' : 'image')} className="ms-auto shrink-0 cursor-pointer text-[#F5F3F0]/50">
                      Clear
                    </span>
                  </>
                ) : file === 'video' ? (
                  'Comments are pinned to where the video is when you send.'
                ) : (
                  <>
                    <span>
                      On page <Num value={page} /> of 4
                    </span>
                    <span className="ms-auto flex">
                      <span onClick={page > 1 ? go('pdf') : undefined} className={`${smallStep} ${page <= 1 ? 'opacity-30' : 'cursor-pointer'}`}>
                        <Icon name="chevronLeft" size={10.8} />
                      </span>
                      <span onClick={page < 2 ? go('page2') : undefined} className={`${smallStep} -ms-px cursor-pointer`}>
                        <Icon name="chevronRight" size={10.8} />
                      </span>
                    </span>
                  </>
                )}
              </div>
            ) : null}
            <div onClick={phase === 'video' ? go('videoTyping') : undefined} className={`flex h-11 items-center gap-2 border bg-[#141414] ps-3 pe-1.5 transition-colors duration-200 ${focused ? 'border-white/30' : 'border-[#262626]'} ${phase === 'video' ? 'cursor-text' : ''}`}>
              <span className="flex min-w-0 flex-1 items-center truncate text-xs">
                {typed ? (
                  <>
                    <span className="truncate text-[#F5F3F0]">{typed}</span>
                    <Caret />
                  </>
                ) : (
                  <>
                    {focused ? <Caret /> : null}
                    <span className="text-[#F5F3F0]/40">Add a comment…</span>
                  </>
                )}
              </span>
              <span onClick={sendTo && typed ? go(sendTo) : undefined} className={`inline-flex size-8 shrink-0 items-center justify-center bg-[#F5F3F0] text-[#181818] transition-opacity duration-200 ${typed ? 'cursor-pointer' : 'opacity-40'}`}>
                <Icon name="arrowRight" size={12.6} />
              </span>
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}

// ---------- the worker's task page ----------

function WorkerTask({ live, onOpen }: { live: boolean; onOpen?: () => void }) {
  const facts: [string, string][] = [
    ['Client', CLIENT],
    ['Type', 'Plan · Landing Page Design'],
    ['Due', 'Dec 18, 2026'],
    ['Submitted', 'Dec 5, 2026'],
  ]
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-6">
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <p className="text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase">Plan request · {CLIENT}</p>
          <h1 className="truncate text-2xl/[31px] font-medium tracking-[-0.05em]">Spring launch page</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-8 items-center border border-[#373737] px-1.5">
            <StatusTag status="in_progress" />
          </span>
          <span className="inline-flex h-8 items-center gap-1.5 bg-[#F5F3F0] px-4 text-xs font-medium text-[#181818]">
            <Icon name="upload" size={12.6} />
            Upload delivery
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-4 border border-[#373737] bg-[#171717]">
        {facts.map(([label, value], i) => (
          <div key={label} className={`grid gap-1.5 px-5 py-3 ${i ? 'border-s border-[#373737]' : ''}`}>
            <dt className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">{label}</dt>
            <dd className="truncate text-xs text-[#F5F3F0]/90">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex min-h-0 flex-1 gap-4">
        <section className="flex min-w-0 flex-1 flex-col border border-[#373737] bg-[#0E0E0E]">
          <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#262626] bg-[#141414] px-5">
            <h2 className="text-[11px] font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase">Brief</h2>
            <span className="text-[11px] text-[#F5F3F0]/40">From the client · read only</span>
          </header>
          <div className="grid gap-2 border-b border-[#1F1F1F] px-5 py-4">
            <p className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">Note from Teloa Admin</p>
            <p className="text-xs leading-relaxed text-[#F5F3F0]/85">Hero first, then the three features. Keep to Kally’s colours.</p>
          </div>
          <div className="grid gap-3 border-b border-[#1F1F1F] px-5 py-4">
            <p className="text-[13px]/[18px] font-medium">Spring launch page</p>
            <p className="text-xs/5 text-[#F5F3F0]/75">One page for the spring range: a hero, three features and a sign-up form. It should feel light and warm, like the season.</p>
          </div>
          <div className="grid gap-2 border-b border-[#1F1F1F] px-5 py-4">
            <p className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">Brand</p>
            <p className="text-xs text-[#F5F3F0]/85">Kally</p>
          </div>
          <div className="grid gap-2 px-5 py-4">
            <p className="text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">References</p>
            <p className="flex items-center gap-1.5 text-[11px] text-[#F5F3F0]/75">
              <Icon name="link" size={10.8} className="opacity-60" />
              <span className="underline underline-offset-2">kally.xyz</span>
            </p>
          </div>
        </section>

        <section className="flex w-[460px] shrink-0 flex-col overflow-hidden border border-[#373737] bg-[#0E0E0E]">
          <div className="flex shrink-0">
            {['Internal thread', 'Files', 'Activity'].map((label, i) => (
              <span key={label} className={`flex h-10 flex-1 items-center justify-center border-b border-[#262626] text-xs ${i ? 'border-s' : ''} ${i === 0 ? 'border-b-transparent bg-[#0E0E0E] font-medium text-[#F5F3F0]' : 'bg-[#171717] text-[#F5F3F0]/55'}`}>
                {label}
              </span>
            ))}
          </div>
          <p className="mx-5 mt-4 flex shrink-0 items-center gap-2 border border-[#262626] px-3 py-2 text-[11px] text-[#F5F3F0]/50">
            <Icon name="lock" size={10.8} className="opacity-70" />
            Only you and your admin see this thread.
          </p>
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden px-5 py-4">
            <DayDivider label="Dec 6" />
            <Grow animate={live}>
              <div className="flex flex-col items-start gap-1">
                <FileCard name={FILES.image.name} size={FILES.image.size} comments={3} width={280} preview={<Cover w={260} h={195} />} onClick={onOpen} />
                <div className="max-w-[85%] border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-xs/[18px] text-[#F5F3F0]/90">{SHARED_NOTE(FILES.image.name)}</div>
                <span className="text-[10px] text-[#F5F3F0]/35">{TEAM} · 11:02 AM</span>
              </div>
            </Grow>
          </div>
          <div className="shrink-0 border-t border-[#262626] p-3">
            <div className="flex h-10 items-center border border-[#262626] bg-[#141414] ps-3 pe-1.5">
              <span className="flex-1 text-xs text-[#F5F3F0]/40">Message your admin…</span>
              <span className="inline-flex size-7 items-center justify-center bg-[#F5F3F0] text-[#181818] opacity-40">
                <Icon name="arrowUp" size={12.6} />
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

// ---------- the screen ----------

function Screen({ state, api, onSurface }: { state: State; api: DemoApi; onSurface: (s: Surface) => void }) {
  const reduce = useReducedMotion()
  const { phase } = state
  const { surface } = view(phase)
  const [clock] = useState(makeClock)
  useEffect(() => onSurface(surface), [surface, onSurface])
  const go = (p: Phase) => () => api.go(STEP[p])
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: reduce ? 0 : 0.35 } }

  return (
    <TeloaRoot>
      <AnimatePresence initial={false}>
        <motion.div key={surface} className="absolute inset-0" {...fade}>
          {surface === 'worker' ? (
            <AppShell
              surface="worker"
              page="tasks"
              trail="Spring launch page"
              overlay={
                <AnimatePresence initial={false}>
                  {phase === 'worker' ? (
                    <motion.div key="gallery" className="absolute inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.15 }}>
                      <Gallery role="worker" phase={phase} clock={clock} go={go} />
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              }
            >
              <WorkerTask live={phase === 'workerThread'} onOpen={go('worker')} />
            </AppShell>
          ) : (
            <Gallery role={surface} phase={phase} clock={clock} go={go} />
          )}
        </motion.div>
      </AnimatePresence>
    </TeloaRoot>
  )
}

// ---------- steps ----------

/** The whole window on desktop; `x` steers the phone, which sees about 44% of the width: 78 keeps the comments panel in view. */
const WHOLE = (x: number, y = 50) => ({ scale: 1, at: { x, y } })

const STEPS: DemoStep<State>[] = [
  {
    label: 'The client opens a file Teloa sent in the request’s chat. Each comment sits on a numbered pin.',
    state: { phase: 'image' },
    cursor: onImage(58, 70),
    zoom: WHOLE(31),
    hold: 2000,
  },
  {
    label: 'A click on the headline drops pin 3. The spot is saved in percent, so the pin stays put at any zoom.',
    state: { phase: 'pin' },
    cursor: onImage(23, 31),
    click: true,
    zoom: { scale: 1.8, at: onImage(28, 36) },
    hold: 1600,
  },
  {
    label: 'The box now reads “Commenting on spot 3”, so it’s clear which pin the words belong to.',
    state: { phase: 'typing' },
    cursor: INPUT,
    zoom: { scale: 1.9, at: { x: 73.7, y: 80 } }, phone: pct(1107, 730),
    hold: 2200,
  },
  {
    label: 'Sent: pin 3 turns solid and joins the list. Teloa’s reply arrives live, under the comment it answers.',
    state: { phase: 'sent' },
    cursor: SEND,
    click: true,
    zoom: { scale: 1.75, at: { x: 71.4, y: 47 } }, phone: pct(1107, 380),
    hold: 2900,
  },
  {
    label: 'The next file is a PDF. Nothing on it yet, and the box shows which page is in view.',
    state: { phase: 'pdf' },
    cursor: THUMB_PDF,
    click: true,
    zoom: WHOLE(60),
    hold: 1600,
  },
  {
    label: 'Next page scrolls to page 2. A comment made now is tied to that page.',
    state: { phase: 'page2' },
    cursor: NEXT_PAGE,
    click: true,
    zoom: WHOLE(78),
    hold: 1600,
  },
  {
    label: 'A click on page 2 drops a pin there, so the comment keeps its page as well as its spot.',
    state: { phase: 'pdfPin' },
    cursor: onPage2(34, 24),
    click: true,
    zoom: { scale: 1.5, at: { x: 40, y: 40 } }, phone: { x: 37.5, y: 50 },
    hold: 2500,
  },
  {
    label: 'Sent: the card reads Page 2. Clicking it later scrolls the PDF straight back to that page.',
    state: { phase: 'pdfSent' },
    cursor: SEND,
    click: true,
    zoom: { scale: 2, at: { x: 75, y: 27 } }, phone: pct(1107, 160),
    hold: 2200,
  },
  {
    label: 'On a video, the box says it: comments are pinned to where the video is when you send.',
    state: { phase: 'video' },
    cursor: NEXT_FILE,
    click: true,
    zoom: WHOLE(78),
    hold: 2200,
  },
  {
    label: 'The client types a note while the video keeps playing.',
    state: { phase: 'videoTyping' },
    cursor: INPUT,
    click: true,
    zoom: { scale: 1.9, at: { x: 73.7, y: 80 } }, phone: pct(1107, 735),
    hold: 2600,
  },
  {
    label: 'Sent: the card carries the second the video was at. Clicking it jumps the video back there.',
    state: { phase: 'videoSent' },
    cursor: SEND,
    click: true,
    zoom: { scale: 1.9, at: { x: 73.7, y: 28 } }, phone: pct(1107, 160),
    hold: 2300,
  },
  {
    label: 'Admin app, same thread. Comments on deliveries reach the worker on their own; chat files wait for the admin.',
    state: { phase: 'admin' },
    zoom: WHOLE(78),
    hold: 2100,
  },
  {
    label: 'Share all with worker sends this file’s comments, and every later one, to the worker. It can’t be undone.',
    state: { phase: 'shared' },
    cursor: SHARE,
    click: true,
    zoom: { scale: 2.2, at: { x: 77.3, y: 24 } }, phone: pct(1140, 70),
    hold: 2400,
  },
  {
    label: 'The file lands in the worker’s internal thread, posted for them by the admin, with its comments attached.',
    state: { phase: 'workerThread' },
    zoom: { scale: 1.55, at: { x: 67.7, y: 58 } }, phone: { x: 80, y: 50 },
    hold: 2000,
  },
  {
    label: 'The worker sees the same pins, marked as the client’s. Read only: questions go to the admin, not the client.',
    state: { phase: 'worker' },
    cursor: WORKER_FILE,
    click: true,
    zoom: { scale: 1.35, at: { x: 63, y: 58 } }, phone: pct(1080, 470),
    hold: 3000,
  },
]

/** The same Spring launch page request (id 24) as the request-flow demo. */
const URLS: Record<Surface, string> = {
  client: 'app.teloa.xyz/plan-requests?request=24',
  admin: 'admin.teloa.xyz/plan-requests?request=24',
  worker: 'worker.teloa.xyz/tasks/24',
}

export default function TeloaCommentsDemo({ caption }: { caption?: string | null }) {
  const [surface, setSurface] = useState<Surface>('client')
  return (
    <DemoStage<State>
      title="Teloa: feedback pinned to the exact spot"
      frame="browser"
      canvas={{ w: CW, h: CH }}
      url={URLS[surface]}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} onSurface={setSurface} />}
      caption={caption}
    />
  )
}
