'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { hostGrotesk } from './fonts'
import { Button, C, EASE_OUT, Header, Icon, IconButton, Pill, RostroScreen, SegmentedControl, Sheet, Tag, Toggle, TYPE, Txt, type IconName } from './rostro-ui'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'

/*
 * Rostro's recorder: the teleprompter setup sheet over the live camera, the countdown,
 * recording with Follow my voice, Paused, then Video and takes, where a saved take
 * lands. No glow, beam or orb runs on these screens in the app, so none runs here.
 */

// ---------- the script on the teleprompter (spoken hook, body, call to action) ----------

const TITLE = 'What a barista orders on their day off'
const SCRIPT = [
  'I asked my baristas what they order on their day off. Not one of them said a latte.',
  "Here's why. After two hundred drinks a shift, sweet gets old fast. Two of them go straight for a plain filter coffee, black, at somebody else's café.",
  "One orders a cortado. Half espresso, half warm milk, no latte art. She says it's the quickest way to tell if the beans are any good.",
  "And the newest on the team? An iced oat flat white with one pump of vanilla. In his words: on my day off, I'm the customer.",
  "So next time you can't choose, skip the menu board and ask what the barista drinks. That's the best cup in the room.",
  "Tell me your go-to order in the comments, and I'll make the best one on Friday.",
]
const PARAGRAPHS = SCRIPT.map((text) => text.split(' '))
const WORDS = PARAGRAPHS.flat()
const TOTAL = WORDS.length
/** Where each paragraph's first word sits in WORDS. */
const STARTS = PARAGRAPHS.map((_, p) => PARAGRAPHS.slice(0, p).reduce((n, words) => n + words.length, 0))

// ---------- canvas layout (390 × 844, the app's points) ----------

const STATUS = 54
/** The 9:16 camera preview, centred on the screen as the recorder draws it. */
const PREVIEW = { top: (844 - 390 * (16 / 9)) / 2, height: 390 * (16 / 9) }
/** The script panel: 12 under the top row, 16 in from the sides, 24 inside. */
const PANEL_TOP = STATUS + 48 + 12
const LINE = 32
const PANEL_LINES = 6
/** Controls: 20 above the home indicator; the mode chip 26 above them; the note 56 above the chip. */
const CONTROLS_BOTTOM = 34 + 20
const SAY = TYPE['Prompter/Current']
const HERO: CSSProperties = { fontFamily: hostGrotesk.style.fontFamily, fontWeight: 800, fontSize: 160, lineHeight: '160px', letterSpacing: -4 }
const CAMERA = '/demos/rostro/camera.webp'

// ---------- state ----------

/** Words said: the place moves from `from` through each leg (to, ms), word by word. */
type Said = { from: number; legs: readonly (readonly [number, number])[] }
/** The REC clock in seconds when the step starts; with `to`, it runs there over `ms`, then on in real time. */
type Rec = { at: number; to?: number; ms?: number }

type State = {
  stage: 'setup' | 'countdown' | 'recording' | 'paused' | 'takes'
  mode: 'fixed' | 'voice'
  said?: Said
  rec?: Rec
  /** Video and takes: which take has the lime bar, and whether Take 3's actions are open. */
  best?: 2 | 3
  actions?: boolean
}

const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

// ---------- hooks: the voice, the REC clock, the countdown ----------

/** How long a word takes to say, and the pause after it (commas and full stops). */
const BURST = 200
const sayTime = (word: string) => 0.42 + word.length * 0.07
const pauseAfter = (word: string) => (/[.?!]$/.test(word) ? 0.55 : /[,:]$/.test(word) ? 0.25 : 0)

/**
 * The place in the script (the next word to say), moving as if spoken: longer words take
 * longer, sentences end with a pause, and words land in the small bursts a phone's
 * recogniser hears them in. Shows the end at once with Reduce Motion.
 */
function useSaid(said: Said | undefined): number {
  const reduce = useReducedMotion()
  const end = said ? (said.legs[said.legs.length - 1]?.[0] ?? said.from) : 0
  const animate = !!said && said.legs.length > 0 && !reduce
  const id = useMemo(() => `${JSON.stringify(said)}|${animate}`, [said, animate])
  const [s, setS] = useState({ id, n: said?.from ?? 0 })
  useEffect(() => {
    if (!animate || !said) return
    const times: number[] = []
    let start = 0
    let at = said.from
    for (const [to, ms] of said.legs) {
      const words = WORDS.slice(at, to)
      let acc = 0
      const marks = words.map((w) => {
        acc += sayTime(w)
        const mark = acc
        acc += pauseAfter(w)
        return mark
      })
      const scale = acc > 0 ? ms / acc : 0
      for (const m of marks) times.push(start + m * scale)
      start += ms
      at = to
    }
    const t0 = performance.now()
    let raf = 0
    let shown = -1
    const tick = (now: number) => {
      const elapsed = now - t0
      const heard = elapsed >= start ? Infinity : Math.floor(elapsed / BURST) * BURST
      let n = 0
      while (n < times.length && times[n] <= heard) n++
      if (n !== shown) {
        shown = n
        setS({ id, n: said.from + n })
      }
      if (n < times.length) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [animate, id, said])
  if (!said) return 0
  if (!animate) return end
  return s.id === id ? s.n : said.from
}

/** The REC chip's seconds: counting while recording, held while paused. */
function useRecClock(rec: Rec | undefined, running: boolean): number {
  const reduce = useReducedMotion()
  const live = !!rec && running && !reduce
  const id = useMemo(() => `${JSON.stringify(rec)}|${live}`, [rec, live])
  const [s, setS] = useState({ id, v: rec?.at ?? 0 })
  useEffect(() => {
    if (!live || !rec) return
    const t0 = performance.now()
    const run = rec.to !== undefined && rec.ms ? rec.ms / 1000 : 0
    let raf = 0
    let shown = -1
    const tick = (now: number) => {
      const t = (now - t0) / 1000
      const v =
        run && t < run ? rec.at + ((rec.to ?? rec.at) - rec.at) * (1 - Math.pow(1 - t / run, 2)) : run ? (rec.to ?? rec.at) + (t - run) : rec.at + t
      const whole = Math.floor(v)
      if (whole !== shown) {
        shown = whole
        setS({ id, v: whole })
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [live, id, rec])
  if (!rec) return 0
  if (!live) return rec.to ?? rec.at
  return s.id === id ? s.v : rec.at
}

/** 3, 2, 1 a second apart while the countdown shows. */
function useCountdown(active: boolean): number {
  const reduce = useReducedMotion()
  const [count, setCount] = useState(3)
  useEffect(() => {
    if (!active || reduce) return
    const timers = [1000, 2000].map((ms, i) => setTimeout(() => setCount(2 - i), ms))
    return () => {
      timers.forEach(clearTimeout)
      setCount(3)
    }
  }, [active, reduce])
  return active && !reduce ? count : 3
}

// ---------- small parts ----------

const reset: CSSProperties = { appearance: 'none', border: 0, margin: 0, padding: 0, font: 'inherit', color: 'inherit', background: 'none', cursor: 'pointer' }

/** A button when it does something in the demo, a plain box otherwise. */
function Tap({ onClick, label, style, children }: { onClick?: () => void; label?: string; style?: CSSProperties; children: ReactNode }) {
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} style={{ ...reset, ...style }}>
      {children}
    </button>
  ) : (
    <div style={style}>{children}</div>
  )
}

/** Figma "Flip button": a dark circle over the camera, 48 (40 over the setup sheet). */
function Circle({ icon = 'flip', small, label }: { icon?: IconName; small?: boolean; label: string }) {
  const d = small ? 40 : 48
  return (
    <div role="img" aria-label={label} style={{ width: d, height: d, borderRadius: 999, backgroundColor: C.overControl, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Icon name={icon} size={small ? 20 : 30} />
    </div>
  )
}

/** Figma "REC chip": "Starting in 3", "REC 0:12" with a steady red dot (it only pulses on the welcome card), or a yellow "Paused 0:12". */
function RecChip({ state, label }: { state: 'starting' | 'recording' | 'paused'; label: string }) {
  const paused = state === 'paused'
  return (
    <Pill fill={C.overChip} height={36} gap={8} color={paused ? C.yellow : C.text}>
      {state === 'recording' ? <span style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: C.record }} /> : null}
      {paused ? <Icon name="pause" size={14} /> : null}
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{label}</span>
    </Pill>
  )
}

/** Figma "Slider": label and value, then a 4 px rail with a lime fill and an 18 px white knob. */
function Slider({ label, value, at }: { label: string; value: string; at: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Txt v="Label" color={C.text2}>
          {label}
        </Txt>
        <Txt v="Label">{value}</Txt>
      </div>
      <div style={{ position: 'relative', height: 18 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 7, height: 4, borderRadius: 999, backgroundColor: C.raised }} />
        <div style={{ position: 'absolute', left: 0, top: 7, height: 4, width: `${at * 100}%`, borderRadius: 999, backgroundColor: C.lime }} />
        <div style={{ position: 'absolute', top: 0, left: `max(0px, calc(${at * 100}% - 9px))`, width: 18, height: 18, borderRadius: 999, backgroundColor: C.text }} />
      </div>
    </div>
  )
}

/** Figma "Format tile": the shape drawn to its proportions over its label; white when picked. */
const FORMATS = [
  ['9:16', 16, 28],
  ['4:5', 22, 28],
  ['3:4', 21, 28],
  ['1:1', 24, 24],
  ['4:3', 30, 23],
  ['16:9', 34, 19],
] as const
function FormatTile({ format, w, h, selected }: { format: string; w: number; h: number; selected: boolean }) {
  return (
    <div style={{ width: 64, height: 72, flexShrink: 0, borderRadius: 12, backgroundColor: selected ? C.text : C.raised, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      <div style={{ height: 28, display: 'flex', alignItems: 'center' }}>
        <div style={{ width: w, height: h, borderRadius: 4, backgroundColor: selected ? C.onLime : C.text3 }} />
      </div>
      <Txt v="Caption/XS" color={selected ? C.onLime : C.text2}>
        {format}
      </Txt>
    </div>
  )
}

// ---------- the script panel ----------

/**
 * Figma "Teleprompter panel": a dark see-through panel (black 20%, 32 corners) showing six
 * lines of the script in Prompter/Current. With Follow my voice the text never moves by
 * itself: what has been said turns grey (#646464), and the panel keeps the line being said
 * one line down from the top, with the line before it above. Countdown and Paused dim it to 55%.
 */
function Prompter({ place, following, dimmed }: { place: number; following: boolean; dimmed: boolean }) {
  const reduce = useReducedMotion()
  const textRef = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<{ tops: number[]; height: number } | null>(null)

  // Where each word sits, once the text is laid out (and again when the font arrives).
  useEffect(() => {
    const text = textRef.current
    if (!text) return
    let live = true
    const measure = () => {
      if (!live) return
      const words = text.querySelectorAll<HTMLElement>('[data-w]')
      const base = words[0]?.offsetTop ?? 0
      setGeo({ tops: Array.from(words, (w) => w.offsetTop - base), height: text.offsetHeight })
    }
    const ro = new ResizeObserver(measure)
    ro.observe(text)
    document.fonts?.ready.then(measure)
    return () => {
      live = false
      ro.disconnect()
    }
  }, [])

  let y = 0
  if (following && geo) {
    const top = geo.tops[Math.min(place, geo.tops.length - 1)] ?? 0
    y = Math.min(Math.max(0, geo.height - LINE), Math.max(0, top - LINE))
  }

  return (
    <div style={{ position: 'absolute', top: PANEL_TOP, left: 16, right: 16, padding: 24, borderRadius: 32, backgroundColor: C.overPrompter }}>
      <div style={{ height: LINE * PANEL_LINES, overflow: 'hidden' }}>
        <div
          ref={textRef}
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            transform: `translateY(${-y}px)`,
            opacity: dimmed ? 0.55 : 1,
            transition: reduce ? undefined : `transform 420ms cubic-bezier(${EASE_OUT.join(', ')}), opacity 200ms ease-out`,
          }}
        >
          {PARAGRAPHS.map((words, p) => (
            <p key={p} style={{ margin: 0, ...SAY }}>
              {words.map((word, w) => {
                const index = STARTS[p] + w
                return (
                  <span key={w}>
                    <span data-w="" style={{ color: following && index < place ? C.text3 : C.text, transition: reduce ? undefined : 'color 140ms linear' }}>
                      {word}
                    </span>
                    {w < words.length - 1 ? ' ' : null}
                  </span>
                )
              })}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- the recorder ----------

function Recorder({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  // Under Video and takes, the recorder is caught as it saves.
  const stage = state.stage === 'takes' ? 'saving' : state.stage
  const place = useSaid(state.said)
  const seconds = useRecClock(state.rec, stage === 'recording')
  const count = useCountdown(stage === 'countdown')
  const inTake = stage === 'recording' || stage === 'paused' || stage === 'saving'
  const paused = stage === 'paused'
  const voice = state.mode === 'voice'
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: reduce ? 0 : 0.15 } }

  return (
    // Hidden once Video and takes has slid over it, so no edge of the camera shows round it.
    <div style={{ position: 'absolute', inset: 0, visibility: state.stage === 'takes' ? 'hidden' : 'visible', transition: state.stage === 'takes' ? 'visibility 0s linear 0.4s' : undefined }}>
      {/* The live front camera, 9:16, centred. A still photo that drifts like a hand-held phone. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: PREVIEW.top, height: PREVIEW.height, overflow: 'hidden', backgroundColor: C.surface }}>
        <motion.div
          // A touch darker than the photo, as the welcome card shows the feed, so the script reads over a bright sky.
          style={{ position: 'absolute', inset: 0, backgroundImage: `url(${CAMERA})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: 'brightness(0.8)' }}
          animate={reduce ? undefined : { scale: [1.02, 1.045, 1.03, 1.02], x: [0, -4, 3, 0], y: [0, 3, -2, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* Top row: close and flip over the setup sheet; close, the chip and Flip during a take. */}
      {stage === 'setup' ? (
        <div style={{ position: 'absolute', top: STATUS, left: 16, right: 16, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Circle small icon="close" label="Close" />
          <Circle small label="Flip camera" />
        </div>
      ) : (
        <div style={{ position: 'absolute', top: STATUS, left: 16, right: 16, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon="close" size={22} label="Close" />
          <RecChip
            state={inTake ? (paused ? 'paused' : 'recording') : 'starting'}
            label={inTake ? `${paused ? 'Paused' : 'REC'} ${clock(seconds)}` : `Starting in ${count}`}
          />
          <Circle label="Flip camera" />
        </div>
      )}

      <AnimatePresence>
        {stage !== 'setup' ? (
          <motion.div key="panel" {...fade}>
            <Prompter place={place} following={voice} dimmed={stage !== 'recording'} />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* 8.8: the big number and "Get ready", where the record controls will be. */}
      <AnimatePresence>
        {stage === 'countdown' ? (
          <motion.div key="count" {...fade} style={{ position: 'absolute', left: 0, right: 0, bottom: 34 + 106, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 60 }}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={count} style={HERO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.18 }}>
                {count}
              </motion.div>
            </AnimatePresence>
            <Txt v="Body/S" color={C.text2}>
              Get ready. Recording starts after the count.
            </Txt>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* 8.9 and 8.10: the note, the mode chip and the record controls. */}
      <AnimatePresence>
        {inTake ? (
          <motion.div key="controls" {...fade} style={{ position: 'absolute', left: 0, right: 0, bottom: CONTROLS_BOTTOM, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
            <div style={{ position: 'absolute', left: 40, right: 40, bottom: 102 + 26 + 36 + 56, display: 'flex', justifyContent: 'center' }}>
              <AnimatePresence>
                {paused ? (
                  <motion.div key="note" {...fade}>
                    <Txt v="Body/M" style={{ textAlign: 'center' }}>
                      Paused. Resume to keep adding to this take.
                    </Txt>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
            <Pill fill={C.overChip} height={36} px={22}>
              {voice ? 'Listening' : 'Fixed speed'}
            </Pill>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 18 }}>
              <Tap onClick={stage === 'saving' ? undefined : () => api.go(paused ? 6 : 5)} label={paused ? 'Resume' : 'Pause'} style={{ width: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span style={{ marginTop: 16, width: 44, height: 44, borderRadius: 999, backgroundColor: C.overControl, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={paused ? 'play' : 'pause'} size={20} />
                </span>
                <Txt v="Caption" as="span">
                  {paused ? 'Resume' : 'Pause'}
                </Txt>
              </Tap>
              <Tap onClick={stage === 'saving' ? undefined : () => api.go(8)} label="End take" style={{ width: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 76, height: 76, borderRadius: 999, backgroundColor: C.record, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: C.text }} />
                </span>
                <Txt v="Caption" as="span">
                  End take
                </Txt>
              </Tap>
              <div style={{ width: 100, height: 76, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="Label">Take 3</Txt>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* 8.7: the setup panel at the bottom, over the live camera. */}
      <Sheet open={stage === 'setup'} title="Teleprompter" dim={false}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Txt v="Label" color={C.text2}>
            Scroll mode
          </Txt>
          <SegmentedControl options={['Fixed speed', 'Follow my voice']} value={voice ? 1 : 0} onChange={(i) => api.go(i === 1 ? 1 : 0)} />
        </div>
        <Slider label="Speed" value="1.0x" at={(1 - 0.5) / (2 - 0.5)} />
        <Slider label="Text size" value="32 pt" at={(32 - 20) / (40 - 20)} />
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Txt v="Body/M">Mirror text</Txt>
            <Toggle on={false} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Txt v="Body/M">Countdown 3 s</Txt>
            <Toggle on />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Txt v="Label" color={C.text2}>
            Format
          </Txt>
          <div style={{ display: 'flex', gap: 8, margin: '0 -24px', padding: '0 24px', overflow: 'hidden' }}>
            {FORMATS.map(([format, w, h]) => (
              <FormatTile key={format} format={format} w={w} h={h} selected={format === '9:16'} />
            ))}
          </div>
        </div>
        <Button label="Start recording" variant="red" icon="camera" onClick={() => api.go(2)} />
      </Sheet>
    </div>
  )
}

// ---------- 8.11 Video and takes ----------

const TAKES = [
  { n: 1, time: '1:04', size: '128%', pos: '46% 22%' },
  { n: 2, time: '0:59', size: '112%', pos: '58% 30%' },
  { n: 3, time: '0:58', size: '120%', pos: '50% 26%' },
] as const

function Takes({ best, actions, api }: { best: 2 | 3; actions: boolean; api: DemoApi }) {
  const reduce = useReducedMotion()
  const soft = { duration: reduce ? 0 : 0.2 }
  const row = (icon: IconName, label: string, color: string = C.text, onClick?: () => void) => (
    <Tap key={label} onClick={onClick} label={label} style={{ height: 48, display: 'flex', alignItems: 'center', gap: 14, color }}>
      <Icon name={icon} size={22} />
      <Txt v="Body/M" as="span">
        {label}
      </Txt>
    </Tap>
  )
  return (
    <motion.div
      style={{ position: 'absolute', inset: 0, zIndex: 35, backgroundColor: C.bg }}
      initial={{ x: 390 }}
      animate={{ x: 0 }}
      exit={{ x: 390 }}
      transition={{ duration: reduce ? 0 : 0.35, ease: EASE_OUT }}
    >
      <Header title="Video and takes" left="back" right={<IconButton icon="more" label="More" />} />

      <div style={{ position: 'absolute', top: STATUS + 52 + 12, left: 16, right: 16 }}>
        <div style={{ padding: 16, borderRadius: 24, backgroundColor: C.surface, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <Txt v="Title/S">{TITLE}</Txt>
            <div style={{ display: 'flex', columnGap: 12 }}>
              {['3 takes', '9:16', 'Recorded today'].map((m) => (
                <Txt key={m} v="Caption" color={C.text3} as="span">
                  {m}
                </Txt>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, overflow: 'hidden' }}>
            {TAKES.map((take) => {
              const isBest = take.n === best
              return (
                <Tap key={take.n} onClick={take.n === 3 ? () => api.go(9) : undefined} label={`Take ${take.n}, ${take.time}`} style={{ width: 104, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Txt v="Caption" as="span" color={isBest ? C.text : C.text2} style={{ transition: 'color 200ms ease-out' }}>
                    Take {take.n}
                  </Txt>
                  <span style={{ position: 'relative', width: 104, height: 185, borderRadius: 12, overflow: 'hidden', backgroundColor: C.raised, backgroundImage: `url(${CAMERA})`, backgroundSize: take.size, backgroundPosition: take.pos, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="play" size={18} />
                    <span style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 999, backgroundColor: C.overChip, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="download" size={16} />
                    </span>
                    <span style={{ position: 'absolute', right: 4, bottom: 8, padding: '2px 4px', borderRadius: 999, backgroundColor: C.overChip, ...TYPE['Caption/2XS'] }}>{take.time}</span>
                    <AnimatePresence initial={false}>
                      {isBest ? (
                        <motion.span key="best" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={soft} style={{ position: 'absolute', inset: 0 }}>
                          <span style={{ position: 'absolute', top: 6, left: 6 }}>
                            <Tag text="Best" color="lime" />
                          </span>
                          <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: C.lime }} />
                        </motion.span>
                      ) : null}
                    </AnimatePresence>
                  </span>
                </Tap>
              )
            })}
          </div>
        </div>
        <Txt v="Caption" color={C.text3} style={{ marginTop: 4, padding: '0 8px' }}>
          Tap a take to play it. Hold to mark it as best, edit, export or delete.
        </Txt>
      </div>

      <div style={{ position: 'absolute', left: 24, right: 24, bottom: 34, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Button label="Record another take" variant="raised" onClick={() => api.go(0)} />
        <Button label="Edit video" variant="lime" />
      </div>

      {/* LE03: what a held take can do. */}
      <Sheet open={actions} title="Take 3" description={'0:58\u00a0\u00a0\u00a0Recorded today'}>
        <div>
          {row('play', 'Play')}
          {best === 3 ? null : row('check', 'Mark as best take', C.text, () => api.go(10))}
          {row('trim', 'Edit')}
          {row('download', 'Export')}
          {row('close', 'Delete take', C.record)}
        </div>
        <Tap onClick={() => api.go(8)} label="Cancel" style={{ minHeight: 44, marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="Label" as="span" color={C.text2}>
            Cancel
          </Txt>
        </Tap>
      </Sheet>
    </motion.div>
  )
}

// ---------- the screen and the script of the demo ----------

function Screen({ state, api }: { state: State; api: DemoApi }) {
  return (
    <RostroScreen>
      <Recorder state={state} api={api} />
      <AnimatePresence>{state.stage === 'takes' ? <Takes key="takes" best={state.best ?? 2} actions={!!state.actions} api={api} /> : null}</AnimatePresence>
    </RostroScreen>
  )
}

const WIDE = { scale: 1, at: { x: 50, y: 50 } }
const pt = (x: number, y: number): Point => ({ x: (x / 390) * 100, y: (y / 844) * 100 })
const FOLLOW = pt(279, 432)
const START = pt(195, 782)
const PAUSE = pt(77, 726)
const END = pt(195, 726)
const TAKE_3 = pt(308, 348)
const MARK_BEST = pt(120, 578)
const PANEL = { scale: 1.8, at: { x: 50, y: 28 } }

const STEPS: DemoStep<State>[] = [
  {
    label: 'The setup sheet sits over the live camera: scroll mode, speed, text size, mirror, countdown and format.',
    state: { stage: 'setup', mode: 'fixed' },
    // Resting on the sheet beside "Scroll mode", not over her face.
    cursor: pt(310, 388),
    zoom: WIDE,
    hold: 2400,
  },
  {
    label: "Follow my voice uses the phone's own speech recognition, so listening is free and stays on the phone.",
    state: { stage: 'setup', mode: 'voice' },
    cursor: FOLLOW,
    click: true,
    zoom: { scale: 2, at: { x: 50, y: 51 } },
    hold: 2000,
  },
  {
    label: 'Start recording counts down from 3, with the script already up and dimmed so the first line is ready.',
    state: { stage: 'countdown', mode: 'voice' },
    cursor: START,
    click: true,
    zoom: WIDE,
    hold: 3200,
  },
  {
    label: 'REC starts. As Sia speaks, the words she has said turn grey, so the next word is always the first white one.',
    state: { stage: 'recording', mode: 'voice', said: { from: 0, legs: [[13, 5200]] }, rec: { at: 0 } },
    cursor: null,
    zoom: PANEL,
    hold: 5200,
  },
  {
    label: "The script doesn't scroll on a timer here: it moves up a line only when her voice gets to the next one.",
    state: { stage: 'recording', mode: 'voice', said: { from: 13, legs: [[30, 5600]] }, rec: { at: 5.2 } },
    cursor: null,
    zoom: PANEL,
    hold: 5600,
  },
  {
    label: 'Pause holds the take at 0:12: the chip turns yellow and the script dims until she resumes.',
    state: { stage: 'paused', mode: 'voice', said: { from: 30, legs: [] }, rec: { at: 12 } },
    cursor: PAUSE,
    click: true,
    zoom: { scale: 2.2, at: { x: 50, y: 9 } },
    hold: 2600,
  },
  {
    label: 'Resume adds to the same take. No effects run over the camera, which keeps load and battery down.',
    state: { stage: 'recording', mode: 'voice', said: { from: 30, legs: [[38, 3200]] }, rec: { at: 12 } },
    cursor: PAUSE,
    click: true,
    zoom: WIDE,
    hold: 3200,
  },
  {
    label: "Skipping ahead to the end: the line she's on stays second from the top, and the rest waits below.",
    state: { stage: 'recording', mode: 'voice', said: { from: 38, legs: [[TOTAL - 6, 1800], [TOTAL, 2200]] }, rec: { at: 15.2, to: 55, ms: 1800 } },
    cursor: null,
    zoom: { scale: 1.6, at: { x: 50, y: 22 } },
    hold: 4000,
  },
  {
    label: 'End take saves the video on the phone and opens Video and takes, where Take 3 joins the first two.',
    state: { stage: 'takes', mode: 'voice', said: { from: TOTAL, legs: [] }, rec: { at: 58 }, best: 2 },
    cursor: END,
    click: true,
    zoom: WIDE,
    hold: 2600,
  },
  {
    label: 'Holding a take opens its actions: play, mark as best, edit, export or delete.',
    state: { stage: 'takes', mode: 'voice', said: { from: TOTAL, legs: [] }, rec: { at: 58 }, best: 2, actions: true },
    cursor: TAKE_3,
    click: true,
    zoom: WIDE,
    hold: 2200,
  },
  {
    label: 'Mark as best take moves the lime bar and the Best tag to Take 3, ready for Edit video.',
    state: { stage: 'takes', mode: 'voice', said: { from: TOTAL, legs: [] }, rec: { at: 58 }, best: 3 },
    cursor: MARK_BEST,
    click: true,
    zoom: { scale: 1.7, at: { x: 50, y: 40 } },
    hold: 3000,
  },
]

export default function RostroTeleprompterDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro: read while you record, at your pace or following your voice"
      frame="phone"
      canvas={{ w: 390, h: 844 }}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
