'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { DemoStage, type DemoApi, type DemoStep } from './stage'
import {
  BorderBeam,
  Button,
  C,
  EASE_OUT,
  Header,
  Icon,
  IconButton,
  MetalText,
  Pill,
  RostroScreen,
  Sheet,
  TYPE,
  Toast,
  Txt,
  type IconName,
  type PlatformName,
} from './rostro-ui'

/*
 * Rostro's export and share flow, in the app's own words and sizes, on a 390 × 844 canvas.
 */

/** The take's first frame: the same video the editor demo cuts. */
const FRAME = '/demos/rostro/editor-frame.webp'

/**
 * The script's caption and hashtags (the prompt: under 150 characters, 3 to 5 niche tags).
 * The video is the one-pan breakfast the editor demo cuts, so the words match the picture.
 */
const CAPTION = 'One pan, ten minutes, breakfast done. #breakfast #onepan #easyrecipes #cooking'

type Run = readonly [from: number, to: number, ms: number]
type State = {
  screen: 'editor' | 'exporting' | 'exported'
  /** The Export sheet over the editor. */
  sheet?: boolean
  /** The export's progress during this step: from, to, over ms. */
  run?: Run
  /** "Caption copied", keyed by what copied it. */
  toast?: 'copy' | 'tiktok'
  /** The phone handing the video to TikTok. */
  handoff?: boolean
}

const OUT = { scale: 1, at: { x: 50, y: 50 } }

const STEPS: DemoStep<State>[] = [
  {
    label: 'The edit is done. Export waits top right of the editor, in lime.',
    state: { screen: 'editor' },
    // Resting on the grey beside the video, not over the picture.
    cursor: { x: 88, y: 38 },
    hold: 1800,
  },
  {
    label: 'Export opens one sheet that asks only for quality: the canvas was already set in the editor.',
    state: { screen: 'editor', sheet: true },
    cursor: { x: 84.7, y: 9.5 },
    click: true,
    hold: 2200,
  },
  {
    label: 'On Pro, 1080p with no watermark is picked to start with. Each row shows about how big the file will be.',
    state: { screen: 'editor', sheet: true },
    cursor: { x: 56, y: 83.4 },
    zoom: { scale: 2, at: { x: 50, y: 77 } },
    hold: 2600,
  },
  {
    label: 'Export starts. The video itself becomes the progress bar, with a beam running round it.',
    state: { screen: 'exporting', run: [0, 0.04, 1000] },
    cursor: { x: 50, y: 92.65 },
    click: true,
    zoom: OUT,
    hold: 1300,
  },
  {
    label: 'A dark veil draws back left to right on a thin lime edge, so the video comes into colour as it is made.',
    state: { screen: 'exporting', run: [0.04, 0.5, 3000] },
    cursor: null,
    zoom: { scale: 1.9, at: { x: 44, y: 47.5 } },
    hold: 3200,
  },
  {
    label: 'One line gives the time left (sped up here). iPhone pauses apps you leave, so the screen asks you to stay.',
    state: { screen: 'exporting', run: [0.5, 0.93, 2800] },
    zoom: { scale: 1.9, at: { x: 50, y: 74 } },
    hold: 3000,
  },
  {
    label: 'At the end it saves to the phone’s photos and marks the take Exported in the Library.',
    state: { screen: 'exporting', run: [0.93, 1, 900] },
    zoom: OUT,
    hold: 1700,
  },
  {
    label: 'Saved to your photos, in liquid metal. Four tiles hand the video on to the apps people post on.',
    state: { screen: 'exported' },
    cursor: { x: 85, y: 46 },
    hold: 2600,
  },
  {
    label: 'The caption box holds the script’s own caption and hashtags, and can be changed before it’s copied.',
    state: { screen: 'exported' },
    cursor: { x: 84, y: 80.6 },
    // 1.7, centred: on a phone-width stage the phone fills the frame, and 2× cut the box's left edge.
    zoom: { scale: 1.7, at: { x: 50, y: 72 } },
    hold: 2400,
  },
  {
    label: 'Copy puts it on the clipboard. Every tile copies it too, before the video is handed on.',
    state: { screen: 'exported', toast: 'copy' },
    cursor: { x: 90.3, y: 76.1 },
    click: true,
    zoom: OUT,
    hold: 2000,
  },
  {
    label: 'Tapping TikTok copies the caption, then opens TikTok with the video (on iPhone, the share sheet for now).',
    state: { screen: 'exported', toast: 'tiktok', handoff: true },
    cursor: { x: 17.9, y: 62.1 },
    click: true,
    zoom: OUT,
    hold: 3000,
  },
  {
    label: 'Why hand off: TikTok and YouTube keep posts from unaudited apps private, and Instagram’s is business-only.',
    state: { screen: 'exported' },
    cursor: null,
    hold: 3400,
  },
]

export default function RostroExportDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro: export and hand off to the apps people post on"
      frame="phone"
      canvas={{ w: 390, h: 844 }}
      steps={STEPS}
      render={(state, api) => <ExportFlow state={state} api={api} />}
      caption={caption}
    />
  )
}

// ---------- the flow ----------

function ExportFlow({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const pushed = state.screen !== 'editor'
  const push = { duration: reduce ? 0 : 0.4, ease: EASE_OUT }
  return (
    <RostroScreen>
      {/* The editor stays under the export screens, as in the app's stack. */}
      <motion.div style={{ position: 'absolute', inset: 0 }} initial={false} animate={{ x: pushed ? -117 : 0, opacity: pushed ? 0.5 : 1 }} transition={push}>
        <Editor api={api} />
      </motion.div>

      <Sheet open={state.screen === 'editor' && !!state.sheet} title="Export video" description="0:45 at 9:16. Saved to your phone and Library." smallDescription>
        <ExportSheetBody api={api} />
      </Sheet>

      <AnimatePresence>
        {pushed ? (
          <motion.div key="export" style={{ position: 'absolute', inset: 0, zIndex: 35, backgroundColor: C.bg }} initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={push}>
            <AnimatePresence initial={false}>
              <motion.div
                key={state.screen}
                style={{ position: 'absolute', inset: 0 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.2 }}
              >
                {state.screen === 'exporting' ? <Exporting run={state.run} api={api} /> : <Exported toastKey={state.toast} api={api} />}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Handoff open={!!state.handoff} onClose={() => api.go(11)} />
    </RostroScreen>
  )
}

// ---------- 8.12 Editor (behind the sheet) ----------

const PX_PER_SECOND = 30
const NOW = 12
const at = (t: number) => 195 + (t - NOW) * PX_PER_SECOND
/** The same caption lines as the editor demo's take (with 4 between tiles, as Timeline lays them out). */
const CAPTION_TILES = [
  { from: 4, to: 6, text: 'Tomatoes in first,' },
  { from: 6, to: 7.8, text: 'Let them go soft.' },
  { from: 7.8, to: 10.2, text: 'Then two eggs on top.' },
  { from: 10.2, to: 12, text: 'Lid on, three minutes.' },
  { from: 12, to: 13.8, text: 'That’s it.' },
  { from: 13.8, to: 16, text: 'Bread on the side.' },
  { from: 16, to: 18.4, text: 'Salt, chilli, done.' },
] as const
const TOOLS: [IconName, string][] = [
  ['trim', 'Trim'],
  ['split', 'Split'],
  ['trash', 'Delete'],
  ['captions', 'Captions'],
  ['music', 'Music'],
  ['speed', 'Speed'],
  ['plus', 'Add clip'],
]

function Editor({ api }: { api: DemoApi }) {
  const thumbs: CSSProperties = { backgroundImage: `url(${FRAME})`, backgroundSize: '30px 52px', backgroundRepeat: 'repeat-x', backgroundColor: C.raised }
  const band = (top: number): CSSProperties => ({ position: 'absolute', top, left: 0, right: 0, height: 36, backgroundColor: C.surface })
  // Each lane's mute or hide toggle at the far left: a speaker for the video and sounds, an eye for captions.
  const laneIcon = (top: number, height: number, icon: IconName) => (
    <div style={{ position: 'absolute', top, left: 0, width: 60, height, display: 'flex', alignItems: 'center', paddingLeft: 20, boxSizing: 'border-box', background: `linear-gradient(90deg, ${C.surface} 70%, rgba(22, 22, 22, 0))`, color: C.text2 }}>
      <Icon name={icon} size={18} />
    </div>
  )
  return (
    <>
      <Header title="Edit" left="close" action={{ label: 'Export', pill: true, onClick: () => api.go(1) }} />

      {/* the preview, on the surface grey that frames it (laid out as in the editor demo) */}
      <div style={{ position: 'absolute', top: 114, left: 0, right: 0, height: 348, backgroundColor: C.surface }}>
        <div style={{ position: 'absolute', top: 0, left: (390 - 196) / 2, width: 196, height: 348, backgroundImage: `url(${FRAME})`, backgroundSize: 'cover', backgroundPosition: '50% 30%' }} />
      </div>

      {/* play, time, undo / redo, Canvas */}
      <div style={{ position: 'absolute', top: 478, left: 16, right: 16, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Icon name="play" size={20} />
          <span style={{ display: 'flex', gap: 4 }}>
            <Txt v="Label" as="span">
              0:12
            </Txt>
            <Txt v="Label" as="span" color={C.text3}>
              / 0:45
            </Txt>
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <IconButton icon="undo" size={22} />
          <IconButton icon="redo" size={22} style={{ marginLeft: -12, marginRight: 12 }} />
          <Pill height={32} px={10} gap={6} style={TYPE['Caption/S']}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <path d="M7 3V15C7 16.1 7.9 17 9 17H21 M3 7H15C16.1 7 17 7.9 17 9V21" />
            </svg>
            Canvas 9:16
            <Icon name="chevron-down" size={16} color={C.text2} />
          </Pill>
        </div>
      </div>

      {/* the timeline slides under a fixed playhead */}
      <div style={{ position: 'absolute', top: 530, left: 0, right: 0, height: 178, overflow: 'hidden' }}>
        {[6, 8, 10, 12, 14, 16, 18].map((t) => (
          <div key={t} style={{ position: 'absolute', top: 2, left: at(t) - 30, width: 60, textAlign: 'center', color: C.text3, ...TYPE['Caption/2XS'] }}>
            0:{String(t).padStart(2, '0')}
          </div>
        ))}
        <div style={{ position: 'absolute', top: 24, left: at(0), width: at(9.2) - at(0), height: 52, borderRadius: 8, ...thumbs }} />
        <div style={{ position: 'absolute', top: 24, left: at(9.2) + 4, width: at(45) - at(9.2), height: 52, borderRadius: 8, ...thumbs }} />
        <div style={band(80)} />
        {CAPTION_TILES.map((c) => (
          <div key={c.text} style={{ position: 'absolute', top: 80, left: at(c.from), width: at(c.to) - at(c.from) - 4, boxSizing: 'border-box', textOverflow: 'ellipsis', height: 36, borderRadius: 8, padding: '0 6px', display: 'flex', alignItems: 'center', backgroundColor: C.limeSoft, color: C.lime, whiteSpace: 'nowrap', overflow: 'hidden', ...TYPE['Caption/XS'] }}>
            {c.text}
          </div>
        ))}
        <div style={band(120)} />
        <div style={{ position: 'absolute', top: 120, left: at(8), width: at(45) - at(8), height: 36, borderRadius: 8, padding: '0 6px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 4, backgroundColor: C.raised, color: C.text, ...TYPE['Caption/XS'] }}>
          <Icon name="music" size={14} />
          Love Train
        </div>
        {laneIcon(24, 52, 'volume')}
        {laneIcon(80, 36, 'eye')}
        {laneIcon(120, 36, 'volume')}
        <div style={{ position: 'absolute', top: 20, bottom: 0, left: 194, width: 2, backgroundColor: C.text }}>
          <div style={{ width: 10, height: 10, margin: '-5px 0 0 -4px', borderRadius: 999, backgroundColor: C.text }} />
        </div>
      </div>

      {/* the tool bar: 80 tall on surface, 22 px icons and Caption/XS labels, as in the editor demo */}
      <div style={{ position: 'absolute', top: 730, left: 0, right: 0, height: 80, padding: '0 8px', display: 'flex', backgroundColor: C.surface }}>
        {TOOLS.map(([icon, label]) => (
          <div key={label} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, paddingTop: 14, color: C.text2 }}>
            <Icon name={icon} size={22} />
            <span style={{ ...TYPE['Caption/XS'], whiteSpace: 'nowrap' }}>{label}</span>
          </div>
        ))}
      </div>
    </>
  )
}

// ---------- 8.13 Export sheet ----------

/** Figma "Choice row": round radio, title and subtitle, trailing size. Selected is the soft lime fill. */
function ChoiceRow({ title, subtitle, trailing, selected, onClick }: { title: string; subtitle: string; trailing: string; selected: boolean; onClick?: () => void }) {
  const Box = onClick ? 'button' : 'div'
  return (
    <Box
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={{ all: 'unset', boxSizing: 'border-box', width: '100%', minHeight: 60, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', borderRadius: 24, backgroundColor: selected ? C.limeSoft : C.raised, cursor: onClick ? 'pointer' : undefined }}
    >
      <span style={{ width: 22, height: 22, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? C.lime : C.border }}>
        {selected ? <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: C.onLime }} /> : null}
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Txt v="Title/XS" as="span">
          {title}
        </Txt>
        <Txt v="Caption" as="span" color={C.text2}>
          {subtitle}
        </Txt>
      </span>
      <Txt v="Title/XS" as="span">
        {trailing}
      </Txt>
    </Box>
  )
}

/** With Pro: 720p "Smaller file" and 1080p "No watermark" (picked), sizes for 45 s, white Export. */
function ExportSheetBody({ api }: { api: DemoApi }) {
  return (
    <div>
      <Txt v="Label" color={C.text2} style={{ marginTop: 2 }}>
        Quality
      </Txt>
      <div role="radiogroup" aria-label="Quality" style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <ChoiceRow title="720p" subtitle="Smaller file" trailing="About 25 MB" selected={false} />
        <ChoiceRow title="1080p" subtitle="No watermark" trailing="About 60 MB" selected onClick={() => api.go(2)} />
      </div>
      <Button label="Export" variant="white" style={{ marginTop: 16 }} onClick={() => api.go(3)} />
    </div>
  )
}

// ---------- 8.14 Exporting ----------

/** The export as the demo plays it: about 20 s of work, sped up. */
const SIM_TOTAL_MS = 20000
/** How often the native exporter reports progress, roughly. */
const REPORT_MS = 160

/** The progress the exporter reports during a step, rising from `from` to `to`. */
function useProgress(run: Run | undefined): number {
  const reduce = useReducedMotion()
  const [from, to, ms] = run ?? [1, 1, 0]
  const animate = !!run && !reduce && to > from && ms > 0
  const id = `${from}|${to}|${ms}`
  const [s, setS] = useState({ id: '', p: from })
  useEffect(() => {
    if (!animate) return
    const t0 = performance.now()
    let timer: ReturnType<typeof setInterval> | undefined = undefined
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / ms)
      setS({ id, p: from + (to - from) * t })
      if (t >= 1) clearInterval(timer)
    }
    timer = setInterval(tick, REPORT_MS)
    return () => clearInterval(timer)
  }, [animate, id, from, to, ms])
  if (!animate) return to
  return s.id === id ? s.p : from
}

/** The app's percentage count: each frame covers 12% of the way to the target, at least 1. */
function useCountTo(target: number): number {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    if (reduce) {
      current.current = target
      return
    }
    let frame = 0
    const tick = () => {
      const gap = target - current.current
      if (gap === 0) return
      const step = Math.sign(gap) * Math.max(1, Math.round(Math.abs(gap) * 0.12))
      current.current = Math.abs(step) >= Math.abs(gap) ? target : current.current + step
      setShown(current.current)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, reduce])
  return reduce ? target : shown
}

/** lib/export.ts statusLine: the time left once there is enough to go on, else what it is doing. */
function statusLine(progress: number, elapsedMs: number): string {
  if (progress >= 0.99) return 'Saving to your phone'
  if (progress < 0.05 || elapsedMs < 1000) return 'Putting your clips together'
  const left = ((elapsedMs / progress) * (1 - progress)) / 1000
  if (left > 90) return `About ${Math.max(2, Math.round(left / 60))} minutes left.`
  return `About ${Math.max(5, Math.ceil(left / 5) * 5)} seconds left.`
}

// ExportScreen: the preview is 55% of the screen's height (464 here), 9:16, centred with
// the line and the notice under it; Cancel 8 above the home indicator area.
const PREVIEW = { w: 261, h: 464, left: 65, top: 136 }

function Exporting({ run, api }: { run?: Run; api: DemoApi }) {
  const reduce = useReducedMotion()
  const progress = useProgress(run)
  const percent = Math.floor(progress * 100)
  const shown = useCountTo(percent)
  return (
    <>
      <div
        role="progressbar"
        aria-label="Exporting in 1080p"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        style={{ position: 'absolute', left: PREVIEW.left, top: PREVIEW.top, width: PREVIEW.w, height: PREVIEW.h, borderRadius: 16, overflow: 'hidden', backgroundColor: C.surface }}
      >
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${FRAME})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
        {/* the veil draws back from the left, easing 400 ms to each new report */}
        <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: PREVIEW.w * (1 - Math.min(1, progress)), overflow: 'hidden', backgroundColor: 'rgba(0, 0, 0, 0.78)', transition: reduce ? undefined : 'width 400ms cubic-bezier(0.45, 0, 0.55, 1)' }}>
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 2, backgroundColor: C.lime, opacity: 0.8 }} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 140, backgroundImage: 'linear-gradient(rgba(11, 11, 11, 0), rgba(11, 11, 11, 0.85))' }} />
        <Txt v="Display/XL" style={{ position: 'absolute', left: 0, right: 0, bottom: 16, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
          {shown}%
        </Txt>
        <BorderBeam />
      </div>
      <Txt v="Title/S" style={{ position: 'absolute', top: PREVIEW.top + PREVIEW.h + 24, left: 16, right: 16, textAlign: 'center' }}>
        {statusLine(progress, progress * SIM_TOTAL_MS)}
      </Txt>
      <Txt v="Body/S" color={C.text2} style={{ position: 'absolute', top: PREVIEW.top + PREVIEW.h + 54, left: 16, right: 16, textAlign: 'center' }}>
        Stay here. Leaving pauses your export.
      </Txt>
      <button type="button" onClick={() => api.go(0)} style={{ all: 'unset', position: 'absolute', left: 16, right: 16, bottom: 42, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.text2, cursor: 'pointer', ...TYPE.Label }}>
        Cancel
      </button>
    </>
  )
}

// ---------- Exported (Figma HA15) ----------

const TILES: { name: string; logo: PlatformName | null }[] = [
  { name: 'TikTok', logo: 'tiktok' },
  { name: 'Instagram', logo: 'instagram' },
  { name: 'YouTube', logo: 'youtube' },
  { name: 'Share', logo: null },
]

/** "Caption copied" shows for 2 s after a copy. */
function useToast(key: string | undefined): boolean {
  const [gone, setGone] = useState<string | null>(null)
  useEffect(() => {
    if (!key) return
    const timer = setTimeout(() => setGone(key), 2000)
    return () => clearTimeout(timer)
  }, [key])
  return !!key && gone !== key
}

function Exported({ toastKey, api }: { toastKey?: State['toast']; api: DemoApi }) {
  const reduce = useReducedMotion()
  const toast = useToast(toastKey)
  return (
    <>
      <div style={{ position: 'absolute', top: 54, left: 8 }}>
        <IconButton icon="close" label="Close" onClick={() => api.go(0)} />
      </div>

      <div style={{ position: 'absolute', top: 98, left: 16, right: 16, paddingTop: 8, display: 'flex', flexDirection: 'column' }}>
        {/* the exported video's first frame, with its play button */}
        <div style={{ position: 'relative', alignSelf: 'center', width: 146, height: 260, borderRadius: 16, overflow: 'hidden', backgroundImage: `url(${FRAME})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundColor: C.surface }}>
          <span style={{ position: 'absolute', left: '50%', top: '50%', width: 44, height: 44, margin: '-22px 0 0 -22px', borderRadius: 999, backgroundColor: C.text, color: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play" size={20} />
          </span>
        </div>
        <MetalText v="Title/L" style={{ marginTop: 24, textAlign: 'center' }}>
          Saved to your photos
        </MetalText>
        <Txt v="Body/S" color={C.text2} style={{ marginTop: 8, textAlign: 'center' }}>
          Pick an app to post. Your caption is copied.
        </Txt>

        <div style={{ marginTop: 32, padding: '0 12px', display: 'flex', justifyContent: 'space-between' }}>
          {TILES.map((t) => {
            const tile = (
              <>
                <span style={{ width: 72, height: 72, borderRadius: 999, backgroundColor: C.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.text }}>
                  {t.logo ? <Icon name={t.logo} size={30} /> : <Icon name="share" size={28} />}
                </span>
                <Txt v="Caption" as="span" style={{ whiteSpace: 'nowrap' }}>
                  {t.name}
                </Txt>
              </>
            )
            const column: CSSProperties = { width: 84, flexShrink: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: C.text }
            return t.logo === 'tiktok' ? (
              <button key={t.name} type="button" aria-label={t.name} onClick={() => api.go(10)} style={{ all: 'unset', cursor: 'pointer', ...column }}>
                {tile}
              </button>
            ) : (
              <div key={t.name} style={column}>
                {tile}
              </div>
            )
          })}
        </div>

        <div style={{ marginTop: 24, minHeight: 60, display: 'flex', alignItems: 'flex-start', borderRadius: 24, backgroundColor: C.surface, padding: '8px 0 8px 14px', boxSizing: 'border-box' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Txt v="Caption" color={C.text2}>
              Caption
            </Txt>
            <Txt v="Body/M" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {CAPTION}
            </Txt>
          </div>
          <IconButton icon="copy" size={16} label="Copy caption" onClick={() => api.go(9)} />
        </div>
      </div>

      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 34, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Button label="Create another" variant="raised" />
        <Button label="Done" variant="white" onClick={() => api.go(0)} />
      </div>

      {/* the toast floats just above the two buttons */}
      <AnimatePresence>
        {toast ? (
          <motion.div
            key="toast"
            style={{ position: 'absolute', left: 0, right: 0, bottom: 174, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: EASE_OUT }}
          >
            <Toast text="Caption copied" />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}

// ---------- the hand-off ----------

const SYSTEM = '-apple-system, BlinkMacSystemFont, system-ui, sans-serif'

/**
 * Not Rostro's UI: the phone taking over. On Android, TikTok's own posting screen opens with
 * the video; on iPhone, the share sheet until TikTok's Share Kit keys exist. Drawn as a plain,
 * neutral system sheet so it doesn't pass for either app.
 */
function Handoff({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reduce = useReducedMotion()
  const t = (delay: number) => ({ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : delay, ease: EASE_OUT })
  return (
    <AnimatePresence>
      {open ? (
        <motion.div key="handoff" style={{ position: 'absolute', inset: 0, zIndex: 38 }} initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.25 }}>
          <motion.button
            type="button"
            aria-label="Back to Rostro"
            onClick={onClose}
            style={{ all: 'unset', position: 'absolute', inset: 0, backgroundColor: 'rgba(0, 0, 0, 0.45)', cursor: 'pointer' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={t(0.45)}
          />
          <motion.div
            style={{ position: 'absolute', left: 8, right: 8, bottom: 8, borderRadius: 34, padding: '32px 24px 44px', backgroundColor: '#1C1C1E', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, fontFamily: SYSTEM, color: '#FFFFFF' }}
            initial={{ y: '115%' }}
            animate={{ y: 0 }}
            transition={t(0.45)}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 56, height: 100, borderRadius: 10, backgroundImage: `url(${FRAME})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
              <Icon name="chevron-right" size={24} color="rgba(235, 235, 245, 0.3)" />
              <div style={{ width: 76, height: 76, borderRadius: 20, backgroundColor: '#000000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="tiktok" size={40} />
              </div>
            </div>
            <div style={{ fontSize: 20, lineHeight: '25px', fontWeight: 600 }}>Opening TikTok…</div>
            <div style={{ position: 'relative', width: 140, height: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: 'rgba(235, 235, 245, 0.12)' }}>
              <motion.div
                style={{ position: 'absolute', top: 0, bottom: 0, width: 56, borderRadius: 999, backgroundColor: 'rgba(235, 235, 245, 0.6)' }}
                initial={{ x: -56 }}
                animate={reduce ? { x: 42 } : { x: [-56, 140] }}
                transition={reduce ? { duration: 0 } : { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
