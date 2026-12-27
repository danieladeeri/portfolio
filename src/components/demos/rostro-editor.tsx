'use client'

import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { DemoStage, type DemoApi, type DemoStep } from './stage'
import { Button, C, Chip, EASE_OUT, Icon, IconButton, RostroScreen, Sheet, ThinkingOrb, Toast, TYPE, Txt, useReveal, type IconName } from './rostro-ui'

/*
 * Rostro's video editor, replayed from how the app works: timeline, tool bar, speed,
 * captions and sound. Laid out on a 390 × 844 phone.
 */

const W = 390
const H = 844
/** Pixels a second: timelineScale(48 s) = min(max(1200 / 48, 14), 60). */
const PX = 25
/** Half a screen of room before and after the video, so the playhead can sit in the middle. */
const PAD = W / 2
/** Where the playhead rests, and where playback starts in the first step. */
const AT = 6
const FROM = 2
const FRAME = '/demos/rostro/editor-frame.webp'
const BROLL = '/demos/rostro/idea-breakfast.webp'

// EditorScreen's column on a 390 × 844 phone: header, preview (flex), play row 16 under it,
// timeline 20 under the row (178 tall), tool bar 22 under the timeline (80 tall), safe area.
const PREVIEW = { top: 114, height: 348 }
const VIDEO = { w: (PREVIEW.height * 9) / 16, h: PREVIEW.height }
const ROW_TOP = 478
const TL_TOP = 530
const TL_HEIGHT = 178
const BAR_TOP = 730
// Timeline: ruler 20, 4 gap, clips 52, 4 gap, lanes 36 with 4 between.
const RULER = 20
const TRACK = 24
const CLIP_H = 52
const LANE = 36
const CAPTION_ROW = TRACK + CLIP_H + 4
const SOUND_ROW = CAPTION_ROW + LANE + 4
const GAP = 4
const THUMB = 30

const EASE = EASE_OUT as unknown as [number, number, number, number]

// ---------- the edit ----------

type Edit = 0 | 1 | 2
type Clip = { id: number; take: boolean; trimStart: number; duration: number; speed: number; start: number; name: string }

/**
 * The video as the editor holds it. 0: as opened (Take 3, a cutaway from the phone, Take 3
 * again: 0:48). 1: split at 0:06. 2: the first part at 2×.
 */
function clipsOf(edit: Edit): Clip[] {
  const raw: Omit<Clip, 'start' | 'name'>[] = [
    { id: 1, take: true, trimStart: 0, duration: edit === 0 ? 12 : edit === 1 ? 6 : 3, speed: edit === 2 ? 2 : 1 },
    ...(edit > 0 ? [{ id: 4, take: true, trimStart: 6, duration: 6, speed: 1 }] : []),
    { id: 2, take: false, trimStart: 0, duration: 13, speed: 1 },
    { id: 3, take: true, trimStart: 12, duration: 23, speed: 1 },
  ]
  let start = 0
  return raw.map((clip, i) => {
    // "Take 3" for a take of this video, else "Clip 2" by its place (EditorScreen clipName).
    const laid = { ...clip, start, name: clip.take ? 'Take 3' : `Clip ${i + 1}` }
    start += clip.duration
    return laid
  })
}

/** What Whisper heard in Take 3, in the file's own time (drafts keep captions in source time). */
const LINES: readonly [number, number, string][] = [
  [0, 2, 'One pan, ten minutes'],
  [2, 4, 'and breakfast is done.'],
  [4, 6, 'Tomatoes in first,'],
  [6, 7.8, 'Let them go soft.'],
  [7.8, 10.2, 'Then two eggs on top.'],
  [10.2, 12, 'Lid on, three minutes.'],
  [12, 13.8, "That's it."],
  [13.8, 16, 'Bread on the side.'],
  [16, 18.4, 'Salt, chilli, done.'],
  [18.4, 21, 'One pan, ten minutes,'],
  [21, 23.4, 'nothing to wash up.'],
  [23.4, 26, 'Try it tomorrow'],
  [26, 28.8, 'and tell me how it went.'],
]

type Cue = { start: number; end: number; text: string }

/** Caption tiles on the timeline: each line placed through the clips, so trims and speed keep words in sync. */
function cuesOf(clips: Clip[]): Cue[] {
  const out: Cue[] = []
  for (const clip of clips) {
    if (!clip.take) continue
    const from = clip.trimStart
    const to = from + clip.duration * clip.speed
    for (const [s, e, text] of LINES) {
      const a = Math.max(s, from)
      const b = Math.min(e, to)
      if (b - a < 0.05) continue
      out.push({ start: clip.start + (a - from) / clip.speed, end: clip.start + (b - from) / clip.speed, text })
    }
  }
  return out
}

/** "0:06": whole seconds. */
const clock = (s: number) => {
  const whole = Math.max(0, Math.floor(s))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** "0:03": rounded up (SpeedSheet clipLength). */
const clipLength = (s: number) => {
  const whole = s <= 0 ? 0 : Math.max(1, Math.ceil(s - 0.05))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

// ---------- the script ----------

type State = {
  edit: Edit
  /** Playing from 0:02 (only the first step). */
  playing?: boolean
  sheet?: 'speed' | 'captions' | 'sounds'
  /** The Speed sheet's knob, before Done (the clip itself changes with the edit). */
  speed?: 2
  captions?: 'working' | 'added' | 'on'
  bar?: 'sound' | 'soundSelected'
  /** A song's preview playing in Add sound. */
  preview?: boolean
  song?: 'selected' | 'on'
  history?: 'undone' | 'redone'
  pulse?: boolean
}

const pt = (x: number, y: number) => ({ x: (x / W) * 100, y: (y / H) * 100 })
const TOOL_Y = 762
const T = {
  speed: pt(302, TOOL_Y),
  slider2x: pt(149, 688),
  done: pt(195, 782),
  captions: pt(195, TOOL_Y),
  generate: pt(195, 774),
  music: pt(248, TOOL_Y),
  sounds: pt(89, TOOL_Y),
  row: pt(250, 444),
  use: pt(332, 444),
  undo: pt(179, 500),
  redo: pt(211, 500),
}
const WIDE = { scale: 1, at: { x: 50, y: 50 } }
const ON_LANES = { scale: 1.7, at: { x: 50, y: 69 } }

const STEPS: DemoStep<State>[] = [
  { label: 'Playback: the playhead stays fixed in the centre and the timeline slides under it.', state: { edit: 0, playing: true }, cursor: null, hold: 3200 },
  // No dot here: it would rest on the Split tool for the whole step, over its label.
  { label: 'Split pauses the video and cuts the clip at the playhead; the first part stays selected, now 6.0 s.', state: { edit: 1 }, cursor: null, zoom: { scale: 1.8, at: { x: 50, y: 71 } }, hold: 2100 },
  { label: 'Speed opens a slider from 0.25× to 100×, spaced by ratio so the everyday speeds get most of the track.', state: { edit: 1, sheet: 'speed' }, cursor: T.speed, click: true, zoom: WIDE, hold: 1500 },
  { label: 'Tapping 2× snaps the knob to the mark: the clip will last 0:03 instead of 0:06.', state: { edit: 1, sheet: 'speed', speed: 2 }, cursor: T.slider2x, click: true, zoom: { scale: 1.7, at: { x: 50, y: 77 } }, hold: 1800 },
  { label: 'The clip now takes half the room on the timeline and everything after it moves up: 0:48 becomes 0:45.', state: { edit: 2 }, cursor: T.done, click: true, zoom: { scale: 1.5, at: { x: 50, y: 70 } }, hold: 2300 },
  { label: 'Auto-captions: pick where the words come from, the spoken language and a style. Bold is the default.', state: { edit: 2, sheet: 'captions' }, cursor: T.captions, click: true, zoom: WIDE, hold: 1600 },
  { label: 'Captions are made on the phone with Whisper: one model download, then they work offline.', state: { edit: 2, sheet: 'captions', captions: 'working' }, cursor: T.generate, click: true, hold: 3600 },
  { label: 'Captions added. The preview draws them exactly as the export burns them in, and each line gets a tile.', state: { edit: 2, captions: 'added' }, zoom: { scale: 1.9, at: { x: 50, y: 34 } }, hold: 2500 },
  { label: 'Music swaps in the sound tools: songs, sound effects, sound from another video, your own audio, a voice-over.', state: { edit: 2, captions: 'on', bar: 'sound' }, cursor: T.music, click: true, zoom: WIDE, hold: 1500 },
  { label: "Add sound lists 95 CC0 songs from Rostro's own storage, chosen so a creator's post never gets a claim.", state: { edit: 2, captions: 'on', bar: 'sound', sheet: 'sounds' }, cursor: T.sounds, click: true, hold: 1500 },
  { label: 'Tapping a song plays its preview, and Use appears.', state: { edit: 2, captions: 'on', bar: 'sound', sheet: 'sounds', preview: true }, cursor: T.row, click: true, hold: 1200 },
  { label: 'Use drops the song at the playhead on its own lane, selected, with trim handles and its own tools.', state: { edit: 2, captions: 'on', bar: 'soundSelected', song: 'selected' }, cursor: T.use, click: true, zoom: ON_LANES, hold: 2200 },
  { label: 'Undo puts the whole edit back one step. Each step is a snapshot, up to 50 of them.', state: { edit: 2, captions: 'on', bar: 'sound', history: 'undone' }, cursor: T.undo, click: true, zoom: ON_LANES, hold: 1800 },
  { label: "Redo brings the song back. All of it runs on Rostro's own engine: AVFoundation on iPhone, Media3 on Android.", state: { edit: 2, captions: 'on', bar: 'sound', song: 'on', history: 'redone', pulse: true }, cursor: T.redo, click: true, zoom: WIDE, hold: 2800 },
]

export default function RostroEditorDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro: a native editor engine built in-house"
      frame="phone"
      canvas={{ w: W, h: H }}
      steps={STEPS}
      render={(state, api) => <Editor state={state} api={api} />}
      caption={caption}
    />
  )
}

// ---------- the screen ----------

const CSS = `
@keyframes re-talk { 0% { transform: scaleY(0.55); } 30% { transform: scaleY(1.05); } 55% { transform: scaleY(0.7); } 100% { transform: scaleY(1.15); } }
@keyframes re-ring { 0% { box-shadow: 0 0 0 0 rgba(220, 251, 110, 0.8); } 100% { box-shadow: 0 0 0 16px rgba(220, 251, 110, 0); } }
@keyframes re-pop { 0%, 100% { transform: scale(1); } 35% { transform: scale(1.08); } }
.re-lobe { position: absolute; bottom: -70px; height: 170px; border-radius: 50%; filter: blur(12px); transform-origin: 50% 100%; animation: re-talk var(--d) ease-in-out var(--l) infinite alternate; }
.re-ring { position: absolute; inset: 0; border-radius: 999px; pointer-events: none; animation: re-ring 1.1s ease-out 0.8s 1 both; }
.re-pop { animation: re-pop 0.6s ease-out 0.8s 1 both; }
@media (prefers-reduced-motion: reduce) { .re-lobe, .re-ring, .re-pop { animation: none; } }
`

function Editor({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const clips = clipsOf(state.edit)
  const duration = clips.reduce((sum, clip) => sum + clip.duration, 0)
  const captionsOn = state.captions === 'added' || state.captions === 'on'
  const cues = captionsOn ? cuesOf(clips) : []
  const song = state.song
  const soundSelected = song === 'selected'
  const playing = !!state.playing && !reduce

  // The playhead's time: it runs by itself while the video plays and rests at 0:06 otherwise.
  const time = useMotionValue(playing ? FROM : AT)
  const [second, setSecond] = useState(playing ? FROM : AT)
  useMotionValueEvent(time, 'change', (v) => setSecond(Math.floor(v)))
  useEffect(() => {
    if (!playing) {
      time.set(AT)
      return
    }
    time.set(FROM)
    const run = animate(time, AT, { duration: AT - FROM, ease: 'linear' })
    return () => run.stop()
  }, [playing, api.playing, time])
  const slide = useTransform(time, (t) => -t * PX)
  const drift = useTransform(time, (t) => 1.02 + (t - FROM) * 0.006)

  const cue = cues.find((c) => AT >= c.start && AT < c.end)
  const bar = state.bar ?? 'editor'
  const go = (i: number) => () => api.go(i)

  return (
    <RostroScreen>
      <style href="rostro-editor-demo" precedence="medium">
        {CSS}
      </style>

      <EditorHeader pulse={!!state.pulse} pulseKey={api.step} />

      {/* Preview: the video's frame, black-edged on the lighter surround. */}
      <div style={{ position: 'absolute', top: PREVIEW.top, left: 0, width: W, height: PREVIEW.height, backgroundColor: C.surface, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: (W - VIDEO.w) / 2, top: 0, width: VIDEO.w, height: VIDEO.h, overflow: 'hidden', backgroundColor: '#000' }}>
          <motion.div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${FRAME})`, backgroundSize: 'cover', backgroundPosition: '50% 30%', scale: drift }} />
          <AnimatePresence>
            {cue ? (
              <motion.div
                key={cue.text}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.35, ease: EASE, delay: reduce ? 0 : 0.25 }}
                style={{ position: 'absolute', left: '7%', right: '7%', bottom: '12%', textAlign: 'center' }}
              >
                {/* Bold: Geist SemiBold, white, 7.4% of the short side, a soft shadow, 12% up (captionLook.ts). */}
                <span style={{ fontFamily: TYPE.Label.fontFamily, fontWeight: 600, fontSize: VIDEO.w * (15 / 203), lineHeight: `${VIDEO.w * (20 / 203)}px`, color: '#FFFFFF', textShadow: '0 0 1.2px #0B0B0B, 0 0 3px rgba(11, 11, 11, 0.55)' }}>{cue.text}</span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {state.captions === 'added' ? (
            <motion.div
              key="added"
              initial={{ opacity: 0, y: -8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
              style={{ position: 'absolute', top: 12, left: 16, right: 16, display: 'flex', justifyContent: 'center' }}
            >
              <Toast text="Captions added" />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Play and time, then Undo, Redo and the Canvas chip. */}
      <div style={{ position: 'absolute', top: ROW_TOP, left: 16, right: 16, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tap onClick={go(0)} label={playing ? 'Pause' : 'Play'} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 }}>
          <Icon name={playing ? 'pause' : 'play'} size={20} />
          <span style={{ display: 'flex', gap: 4, fontVariantNumeric: 'tabular-nums', ...TYPE.Label }}>
            <span>{clock(playing ? second : AT)}</span>
            <span style={{ color: C.text3 }}>/ {clock(duration)}</span>
          </span>
        </Tap>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <IconButton icon="undo" size={22} label="Undo" color={state.edit > 0 ? C.text : C.border} onClick={state.edit > 0 ? go(12) : undefined} />
          <IconButton icon="redo" size={22} label="Redo" color={state.history === 'undone' ? C.text : C.border} onClick={state.history === 'undone' ? go(13) : undefined} style={{ marginLeft: -12, marginRight: 12 }} />
          <div style={{ height: 32, display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px 0 10px', borderRadius: 999, backgroundColor: C.raised, whiteSpace: 'nowrap', ...TYPE['Caption/S'] }}>
            <Glyph d={CROP} size={14} />
            Canvas 9:16
            <Icon name="chevron-down" size={14} color={C.text2} />
          </div>
        </div>
      </div>

      <Timeline clips={clips} edit={state.edit} duration={duration} slide={slide} cues={cues} song={song} soundSelected={soundSelected} reduce={!!reduce} />

      <ToolBar
        kind={bar}
        active={state.sheet === 'speed' ? 'speed' : state.sheet === 'captions' ? 'captions' : undefined}
        onTool={{ split: go(1), speed: go(2), captions: go(5), music: go(8), sounds: go(9) }}
        reduce={!!reduce}
      />

      <Sheet open={state.sheet === 'speed'} title="Speed">
        <SpeedPanel speed={state.edit === 2 || state.speed === 2 ? 2 : 1} onTap={go(3)} onDone={go(4)} reduce={!!reduce} />
      </Sheet>
      <Sheet open={state.sheet === 'captions'} title="Auto-captions" description="Turns what you say into captions you can edit.">
        <CaptionsPanel phase={state.captions === 'working' || state.captions === 'added' ? 'busy' : 'idle'} working={state.captions === 'working'} runKey={api.step} onGenerate={go(6)} reduce={!!reduce} />
      </Sheet>
      <Sheet open={state.sheet === 'sounds'} title="Add sound" description="Music that is safe to post on TikTok, Instagram and YouTube.">
        <SoundsPanel previewing={!!state.preview} onRow={go(10)} onUse={go(11)} />
      </Sheet>
    </RostroScreen>
  )
}

/** A tappable element when it has `onClick` (so visitors can drive the demo), a plain box otherwise. */
function Tap({ onClick, label, style, children }: { onClick?: () => void; label?: string; style?: CSSProperties; children?: ReactNode }) {
  if (!onClick) return <div style={style}>{children}</div>
  return (
    <button type="button" aria-label={label} onClick={onClick} style={{ appearance: 'none', border: 0, margin: 0, padding: 0, font: 'inherit', color: 'inherit', textAlign: 'inherit', backgroundColor: 'transparent', cursor: 'pointer', ...style }}>
      {children}
    </button>
  )
}

/** Icons the kit doesn't carry, with the app's path data (assets/icons crop.svg, bookmark.svg). */
const CROP = 'M6 2V16C6 17.1 6.9 18 8 18H22 M2 6H16C17.1 6 18 6.9 18 8V22'
const BOOKMARK = 'M8 3.5H16C17.1 3.5 18 4.4 18 5.5V20L12 16L6 20V5.5C6 4.4 6.9 3.5 8 3.5Z'
function Glyph({ d, size = 24, color = 'currentColor' }: { d: string; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      <path d={d} />
    </svg>
  )
}

/** Header: close, "Edit", the lime Export pill (which pulses once at the end of the demo). */
function EditorHeader({ pulse, pulseKey }: { pulse: boolean; pulseKey: number }) {
  return (
    <div style={{ position: 'absolute', top: 54, left: 0, right: 0, height: 52, display: 'flex', alignItems: 'center', padding: '0 16px' }}>
      <div style={{ width: 100, display: 'flex' }}>
        <span style={{ width: 44, height: 44, marginLeft: -10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" />
        </span>
      </div>
      <Txt v="Title/S" style={{ flex: 1, textAlign: 'center' }}>
        Edit
      </Txt>
      <div style={{ width: 100, display: 'flex', justifyContent: 'flex-end' }}>
        <span key={pulse ? pulseKey : 'still'} className={pulse ? 're-pop' : undefined} style={{ position: 'relative', height: 34, padding: '0 20px', borderRadius: 999, backgroundColor: C.lime, color: C.onLime, display: 'flex', alignItems: 'center', ...TYPE.Label }}>
          Export
          {pulse ? <span className="re-ring" /> : null}
        </span>
      </div>
    </div>
  )
}

// ---------- timeline ----------

function Timeline({
  clips,
  edit,
  duration,
  slide,
  cues,
  song,
  soundSelected,
  reduce,
}: {
  clips: Clip[]
  edit: Edit
  duration: number
  slide: MotionValue<number>
  cues: Cue[]
  song: State['song']
  soundSelected: boolean
  reduce: boolean
}) {
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 240, damping: 28 }
  const marks: number[] = []
  for (let s = 0; s <= duration + 0.001; s += 5) marks.push(s)
  const lanes = (cues.length > 0 ? 1 : 0) + (song ? 1 : 0)
  // The playhead runs from under the ruler to the bottom of the last lane.
  const bottom = TRACK + CLIP_H + (lanes > 0 ? 4 + lanes * (LANE + 4) : 0)
  const selected = clips[0]
  const selLeft = PAD + selected.start * PX
  const selWidth = selected.duration * PX - GAP
  const clipSelected = !soundSelected

  return (
    <div style={{ position: 'absolute', top: TL_TOP, left: 0, width: W, height: TL_HEIGHT, overflow: 'hidden' }}>
      {/* Bands behind each lane, the timeline's whole length. */}
      <div style={{ position: 'absolute', top: TRACK, left: 0, right: 0, height: CLIP_H, backgroundColor: C.surface }} />
      <AnimatePresence>
        {cues.length > 0 ? <motion.div key="cc-band" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', top: CAPTION_ROW, left: 0, right: 0, height: LANE, backgroundColor: C.surface }} /> : null}
        {song ? <motion.div key="sound-band" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', top: SOUND_ROW, left: 0, right: 0, height: LANE, backgroundColor: C.surface }} /> : null}
      </AnimatePresence>

      <motion.div style={{ position: 'absolute', top: 0, left: 0, x: slide }}>
        {marks.map((m) => (
          <div key={m} style={{ position: 'absolute', top: 0, left: PAD + m * PX - 30, width: 60, height: RULER, display: 'flex', justifyContent: 'center', alignItems: 'center', color: C.text3, ...TYPE['Caption/S'] }}>
            {clock(m)}
          </div>
        ))}

        <AnimatePresence initial={false}>
          {clips.map((clip) => (
            <ClipTile key={clip.id} clip={clip} selected={clipSelected && clip.id === selected.id} spring={spring} entering={clip.id === 4} />
          ))}
        </AnimatePresence>

        {/* The cut: a lime flash where Split went through. */}
        {edit === 1 && !reduce ? (
          <motion.div key="cut" initial={{ opacity: 1, scaleY: 1.2 }} animate={{ opacity: 0, scaleY: 1 }} transition={{ duration: 0.8, ease: 'easeOut' }} style={{ position: 'absolute', top: TRACK - 4, left: PAD + AT * PX - 3, width: 3, height: CLIP_H + 8, borderRadius: 2, backgroundColor: C.lime, boxShadow: `0 0 12px ${C.lime}` }} />
        ) : null}

        {/* Trim handles just outside the selected clip's ends. */}
        {clipSelected ? (
          <>
            <Handle left={selLeft - 20} top={TRACK} height={CLIP_H} grip={16} spring={spring} />
            <Handle left={selLeft + selWidth} top={TRACK} height={CLIP_H} grip={16} spring={spring} />
          </>
        ) : null}

        <AnimatePresence>
          {cues.map((cue, i) => (
            <motion.div
              key={`${cue.text}-${cue.start}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.3, ease: EASE, delay: reduce ? 0 : 0.15 + Math.min(i, 10) * 0.04 }}
              style={{ position: 'absolute', top: CAPTION_ROW, left: PAD + cue.start * PX, width: Math.max((cue.end - cue.start) * PX - GAP, 1), height: LANE, borderRadius: 8, overflow: 'hidden', padding: '0 6px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', backgroundColor: C.limeSoft, color: C.lime, ...TYPE['Caption/XS'] }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cue.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {song ? <SongLane key="song" selected={soundSelected} duration={duration} reduce={reduce} /> : null}
        </AnimatePresence>
      </motion.div>

      {/* The fixed playhead: 2 px with a round knob, over the middle. */}
      <motion.div initial={false} animate={{ height: bottom - RULER }} transition={spring} style={{ position: 'absolute', top: RULER, left: PAD - 1, width: 2, backgroundColor: C.text, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: -5, left: -4, width: 10, height: 10, borderRadius: 999, backgroundColor: C.text }} />
      </motion.div>
    </div>
  )
}

/** A clip tile: its pictures across, "Take 3" and, when selected, its length and the 4 px lime bar. */
function ClipTile({ clip, selected, spring, entering }: { clip: Clip; selected: boolean; spring: object; entering: boolean }) {
  // One picture every 30 px, each placed by its time in the clip's file (Timeline clipPictures).
  const step = (THUMB / PX) * clip.speed
  const end = clip.trimStart + clip.duration * clip.speed
  const pics: { k: number; x: number; t: number }[] = []
  for (let k = Math.floor(clip.trimStart / step); k * step < end; k++) pics.push({ k, x: ((k * step - clip.trimStart) / clip.speed) * PX, t: (k + 0.5) * step })
  return (
    <motion.div
      initial={entering ? { left: PAD + clip.start * PX, width: clip.duration * PX - GAP, x: 12 } : false}
      animate={{ left: PAD + clip.start * PX, width: clip.duration * PX - GAP, x: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={spring}
      style={{ position: 'absolute', top: TRACK, height: CLIP_H, borderRadius: 8, overflow: 'hidden', backgroundColor: C.raised }}
    >
      {pics.map(({ k, x, t }) => (
        <div
          key={k}
          style={{
            position: 'absolute',
            top: 0,
            left: x,
            width: THUMB,
            height: CLIP_H,
            backgroundImage: `url(${clip.take ? FRAME : BROLL})`,
            backgroundSize: 'auto 135%',
            backgroundPosition: `${50 + 30 * Math.sin(t * 0.8)}% ${35 + 25 * Math.cos(t * 0.55)}%`,
          }}
        />
      ))}
      <div style={{ position: 'absolute', top: 6, left: 8, right: 8, display: 'flex', alignItems: 'center', gap: 4, color: C.text, ...TYPE['Caption/S'] }}>
        <span style={{ flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textShadow: '0 1px 2px rgba(0, 0, 0, 0.45)' }}>{clip.name}</span>
        {selected ? <span style={{ flexShrink: 0, padding: '0 6px', borderRadius: 999, backgroundColor: C.bg, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', ...TYPE['Caption/XS'] }}>{`${clip.duration.toFixed(1)} s`}</span> : null}
      </div>
      <AnimatePresence>{selected ? <motion.div key="bar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: C.lime }} /> : null}</AnimatePresence>
    </motion.div>
  )
}

/** A lime trim handle with its dark grip. */
function Handle({ left, top, height, grip, spring }: { left: number; top: number; height: number; grip: number; spring: object }) {
  return (
    <motion.div initial={{ opacity: 0, left }} animate={{ opacity: 1, left }} transition={spring} style={{ position: 'absolute', top, width: 20, height, borderRadius: 8, backgroundColor: C.lime, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 2, height: grip, borderRadius: 999, backgroundColor: C.onLime }} />
    </motion.div>
  )
}

/** "Love Train" on its own lane from the playhead: lime with black text while selected, with trim handles. */
function SongLane({ selected, duration, reduce }: { selected: boolean; duration: number; reduce: boolean }) {
  const left = PAD + AT * PX
  const width = (duration - AT) * PX - GAP
  const ink = selected ? C.onLime : C.text
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }} style={{ position: 'absolute', top: SOUND_ROW, left: 0 }}>
      <motion.div
        initial={{ width: reduce ? width : 0 }}
        animate={{ width, backgroundColor: selected ? C.lime : C.raised }}
        transition={{ width: { duration: reduce ? 0 : 0.6, ease: EASE }, backgroundColor: { duration: 0.2 } }}
        style={{ position: 'absolute', top: 0, left, height: LANE, borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px', boxSizing: 'border-box', color: ink, ...TYPE['Caption/XS'] }}
      >
        <Icon name="music" size={14} color={ink} />
        <span style={{ whiteSpace: 'nowrap' }}>Love Train</span>
      </motion.div>
      {selected ? (
        <>
          <Handle left={left - 20} top={0} height={LANE} grip={10} spring={{ duration: 0 }} />
          <Handle left={left + width} top={0} height={LANE} grip={10} spring={{ duration: 0 }} />
        </>
      ) : null}
    </motion.div>
  )
}

// ---------- tool bars ----------

type ToolKey = 'split' | 'speed' | 'captions' | 'music' | 'sounds'
const EDITOR_TOOLS: [string, IconName, string][] = [
  ['trim', 'trim', 'Trim'],
  ['split', 'split', 'Split'],
  ['delete', 'trash', 'Delete'],
  ['captions', 'captions', 'Captions'],
  ['music', 'music', 'Music'],
  ['speed', 'speed', 'Speed'],
  ['add', 'plus', 'Add clip'],
]
const SOUND_TOOLS: [string, IconName, string][] = [
  ['sounds', 'music', 'Sounds'],
  ['effects', 'sound-fx', 'Sound FX'],
  ['extract', 'extract', 'Extract'],
  ['upload', 'audio-file', 'Your audio'],
  ['record', 'mic', 'Record'],
]
const SELECTED_SOUND_TOOLS: [string, IconName, string][] = [
  ['volume', 'volume', 'Volume'],
  ['trim', 'trim', 'Trim'],
  ['split', 'split', 'Split'],
  ['delete', 'trash', 'Delete'],
]

/** EditorToolBar: 80 tall on surface, tools sharing it, 22 px icons 14 from the top, labels 8 under. */
function ToolBar({ kind, active, onTool, reduce }: { kind: 'editor' | 'sound' | 'soundSelected'; active?: string; onTool: Record<ToolKey, () => void>; reduce: boolean }) {
  const tools = kind === 'editor' ? EDITOR_TOOLS : kind === 'sound' ? SOUND_TOOLS : SELECTED_SOUND_TOOLS
  return (
    <div style={{ position: 'absolute', top: BAR_TOP, left: 0, right: 0, height: 80, backgroundColor: C.surface, overflow: 'hidden' }}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={kind}
          initial={{ opacity: 0, y: reduce ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduce ? 0 : -10 }}
          transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
          style={{ position: 'absolute', inset: 0, display: 'flex', padding: kind === 'editor' ? '0 8px' : '0 8px 0 0' }}
        >
          {kind !== 'editor' ? (
            <div style={{ width: 40, height: 56, marginTop: 12, marginInline: 8, borderRadius: 16, backgroundColor: C.raised, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon name="chevron-right" size={20} style={{ transform: 'scaleX(-1)' }} />
            </div>
          ) : null}
          {tools.map(([key, icon, label]) => {
            const color = key === active ? C.lime : C.text2
            const press = (onTool as Record<string, (() => void) | undefined>)[key]
            return (
              <Tap key={key} onClick={press} label={label} style={{ flex: 1, minWidth: 0, minHeight: 44, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, paddingTop: 14, color }}>
                <Icon name={icon} size={22} color={color} />
                <span style={{ whiteSpace: 'nowrap', transition: 'color 200ms ease-out', ...TYPE['Caption/XS'] }}>{label}</span>
              </Tap>
            )
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// ---------- sheets ----------

const MARKS = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100]
/** Where a speed sits along the track: spaced by ratio from 0.25× to 100× (SpeedSlider speedFraction). */
const frac = (v: number) => Math.log(v / 0.25) / Math.log(400)
const SLIDER_W = W - 48
const INSET = 22
const at = (v: number) => INSET + frac(v) * (SLIDER_W - INSET * 2)

/** Speed (SpeedSheet): the speed, the clip's new length, the slider and a lime Done. */
function SpeedPanel({ speed, onTap, onDone, reduce }: { speed: 1 | 2; onTap: () => void; onDone: () => void; reduce: boolean }) {
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 380, damping: 26 }
  return (
    <div>
      <div style={{ marginTop: 4, height: 36, position: 'relative' }}>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div key={speed} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: reduce ? 0 : 0.25, ease: EASE }}>
            <Txt v="Display/S">{`${speed}×`}</Txt>
          </motion.div>
        </AnimatePresence>
      </div>
      <Txt v="Caption/S" color={C.text2} style={{ marginTop: 8 }}>
        {`Clip length ${clipLength(6 / speed)} (was ${clipLength(6)})`}
      </Txt>
      <Tap onClick={onTap} label="Speed" style={{ position: 'relative', display: 'block', width: SLIDER_W, height: 44, marginTop: 18 }}>
        <span style={{ position: 'absolute', top: 20, left: INSET, right: INSET, height: 4, borderRadius: 999, backgroundColor: C.raised }} />
        <motion.span initial={false} animate={{ width: at(speed) - INSET }} transition={spring} style={{ position: 'absolute', top: 20, left: INSET, height: 4, borderRadius: 999, backgroundColor: C.lime }} />
        {MARKS.map((m) => (
          <span key={m} style={{ position: 'absolute', top: 32, left: at(m) - 2, width: 4, height: 4, borderRadius: 999, backgroundColor: C.text3 }} />
        ))}
        <motion.span initial={false} animate={{ left: at(speed) - 12 }} transition={spring} style={{ position: 'absolute', top: 10, width: 24, height: 24, borderRadius: 999, backgroundColor: C.text, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.35)' }} />
      </Tap>
      <div style={{ position: 'relative', height: 16, marginTop: 4 }}>
        {MARKS.map((m) => (
          <span key={m} style={{ position: 'absolute', top: 0, left: at(m) - 22, width: 44, textAlign: 'center', color: C.text3, ...TYPE['Caption/XS'] }}>{`${m}×`}</span>
        ))}
      </div>
      <Button label="Done" variant="lime" onClick={onDone} style={{ marginTop: 24 }} />
    </div>
  )
}

/** A segmented control with an option that can't be picked yet (Voice-over before any is recorded). */
function Segments({ options, value, disabled }: { options: string[]; value: number; disabled?: number }) {
  const w = 100 / options.length
  return (
    <div style={{ position: 'relative', height: 36, padding: '0 3px', borderRadius: 999, backgroundColor: C.raised, display: 'flex', alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${value * w}% - ${(value * 6) / options.length}px)`, width: `calc(${w}% - ${6 / options.length}px)`, borderRadius: 999, backgroundColor: C.text }} />
      {options.map((o, i) => (
        <div key={o} style={{ position: 'relative', flex: 1, textAlign: 'center', whiteSpace: 'nowrap', color: i === value ? C.onLime : C.text, opacity: i === disabled ? 0.4 : 1, ...TYPE.Label }}>
          {o}
        </div>
      ))}
    </div>
  )
}

const CAPTION_STYLES: { name: string; sample: CSSProperties; box?: boolean }[] = [
  { name: 'Bold', sample: TYPE['Title/M'] },
  { name: 'Clean', sample: TYPE['Prompter/Line'] },
  { name: 'Pop', sample: TYPE['Display/2XS'] },
  { name: 'Boxed', sample: TYPE['Title/M'], box: true },
]
const COLOURFUL = ['255, 70, 120', '60, 190, 255', '175, 70, 255', '60, 220, 130', '255, 150, 40', '90, 100, 255']
const MB_START = 30
const MB_TOTAL = 181

/**
 * Auto-captions (CaptionsSheet): the choices and Generate captions; while it works, the model's
 * download, then the listening stage (the thinking orb over a colourful voice glow) and Cancel.
 */
function CaptionsPanel({ phase, working, runKey, onGenerate, reduce }: { phase: 'idle' | 'busy'; working: boolean; runKey: number; onGenerate: () => void; reduce: boolean }) {
  const got = useReveal(MB_TOTAL - MB_START, 1100, { run: working, key: `mb-${runKey}` })
  const heard = useReveal(100, 2000, { run: working, delay: 1350, key: `cc-${runKey}` })
  const listening = phase === 'busy' && (!working || heard > 0)
  const view = phase === 'idle' ? 'idle' : listening ? 'listen' : 'download'
  const height = view === 'idle' ? 350 : view === 'listen' ? 238 : 136
  const label = (text: string, first?: boolean) => (
    <Txt v="Label" color={C.text2} style={{ marginTop: first ? 0 : 18, marginBottom: 4 }}>
      {text}
    </Txt>
  )
  return (
    <>
      <motion.div initial={false} animate={{ height }} transition={{ duration: reduce ? 0 : 0.32, ease: EASE }} style={{ position: 'relative', overflow: 'hidden' }}>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }}>
            {view === 'idle' ? (
              <div>
                {label('Captions from', true)}
                <Segments options={['Video', 'Voice-over', 'All audio']} value={0} disabled={1} />
                {label('Language')}
                <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', borderRadius: 999, backgroundColor: C.raised }}>
                  <Txt v="Body/M" style={{ flex: 1 }}>
                    English
                  </Txt>
                  <Icon name="chevron-down" size={18} />
                </div>
                {label('Style')}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  {CAPTION_STYLES.map((s, i) => (
                    <div key={s.name} style={{ position: 'relative', width: 80, height: 72, borderRadius: 16, backgroundColor: i === 0 ? C.limeSoft : C.raised, display: 'flex', justifyContent: 'center' }}>
                      {s.box ? <div style={{ position: 'absolute', top: 10, width: 40, height: 28, borderRadius: 4, backgroundColor: C.onLime }} /> : null}
                      <div style={{ position: 'absolute', top: 12, ...s.sample }}>Aa</div>
                      <Txt v="Caption" color={i === 0 ? C.lime : C.text2} style={{ position: 'absolute', top: 48, left: 0, right: 0, textAlign: 'center' }}>
                        {s.name}
                      </Txt>
                    </div>
                  ))}
                </div>
                {label('Background')}
                <Segments options={['None', 'See-through', 'Solid']} value={0} />
              </div>
            ) : view === 'download' ? (
              <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Txt v="Title/XS">Getting captions ready</Txt>
                <Txt v="Caption" color={C.text2} style={{ fontVariantNumeric: 'tabular-nums' }}>{`${MB_START + got} of ${MB_TOTAL} MB`}</Txt>
                <div style={{ height: 4, margin: '4px 0', borderRadius: 999, backgroundColor: C.raised, overflow: 'hidden' }}>
                  <div style={{ height: 4, width: `${((MB_START + got) / MB_TOTAL) * 100}%`, borderRadius: 999, backgroundColor: C.lime }} />
                </div>
                <Txt v="Caption" color={C.text3}>
                  A one-time download. After this, captions work offline.
                </Txt>
              </div>
            ) : (
              <div style={{ marginTop: 18, position: 'relative', height: 220, borderRadius: 24, backgroundColor: C.raised, overflow: 'hidden' }}>
                {COLOURFUL.map((rgb, i) => (
                  <span
                    key={rgb}
                    className="re-lobe"
                    style={{ left: -40 + i * 64, width: 150, backgroundImage: `radial-gradient(closest-side, rgba(${rgb}, 0.6), rgba(${rgb}, 0))`, ['--d' as string]: `${1.1 + (i % 3) * 0.35}s`, ['--l' as string]: `${-i * 0.27}s` } as CSSProperties}
                  />
                ))}
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 16 }}>
                  <ThinkingOrb size={64} />
                  <Txt v="Title/XS" style={{ textAlign: 'center' }}>
                    Listening to your video
                  </Txt>
                  <Txt v="Caption" color={C.text2} style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{`${reduce ? 42 : heard}%`}</Txt>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <Button label={phase === 'idle' ? 'Generate captions' : 'Cancel'} variant={phase === 'idle' ? 'lime' : 'raised'} onClick={phase === 'idle' ? onGenerate : undefined} style={{ marginTop: 4, marginBottom: 8 }} />
    </>
  )
}

/** "For you" on Add sound: the catalog's first songs in its fixed mixed order, coloured by genre. */
const SONGS: { title: string; artist: string; length: string; color: string }[] = [
  { title: 'Night train', artist: 'TRG Banks', length: '3:11', color: C.coral },
  { title: 'Love Train', artist: 'Loyalty Freak Music', length: '2:01', color: C.lime },
  { title: "Beatboxin' Whistlin' And Clickin'", artist: 'John Bartmann', length: '2:24', color: C.sky },
  { title: 'Roller Fever', artist: 'Loyalty Freak Music', length: '2:26', color: C.lime },
  { title: 'OST Music Box 2', artist: 'HoliznaCC0', length: '0:53', color: C.sky },
  { title: 'Interchange', artist: 'TRG Banks', length: '2:55', color: C.coral },
  { title: 'Old Saga', artist: 'Loyalty Freak Music', length: '2:31', color: C.sky },
]
const SOUND_CHIPS = ['For you', 'Saved', 'Afrobeats', 'Upbeat', 'Chill', 'Cinematic', 'Hip-hop', 'Funny']

/** Add sound (SoundLibrarySheet): search, genre chips and song rows; a playing row shows Use. */
function SoundsPanel({ previewing, onRow, onUse }: { previewing: boolean; onRow: () => void; onUse: () => void }) {
  return (
    <>
      <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', borderRadius: 999, backgroundColor: C.raised }}>
        <Icon name="search" size={18} color={C.text3} />
        <Txt v="Body/M" color={C.text3}>
          Search sounds
        </Txt>
      </div>
      <div style={{ display: 'flex', gap: 8, marginInline: -24, paddingInline: 24, overflow: 'hidden' }}>
        {SOUND_CHIPS.map((chip, i) => (
          <Chip key={chip} label={chip} selected={i === 0} />
        ))}
      </div>
      <div style={{ height: 466, marginInline: -8, display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden' }}>
        {SONGS.map((song, i) => {
          const playing = previewing && i === 1
          return (
            <div key={song.title} style={{ height: 64, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px 0 8px', borderRadius: 24, backgroundColor: playing ? C.limeSoft : 'transparent', transition: 'background-color 200ms ease-out' }}>
              <Tap onClick={i === 1 ? onRow : undefined} label={i === 1 ? song.title : undefined} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ position: 'relative', width: 48, height: 48, flexShrink: 0, borderRadius: 12, overflow: 'hidden', backgroundColor: C.raised, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ position: 'absolute', inset: 0, backgroundColor: song.color, opacity: 0.22 }} />
                  {playing ? <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0, 0, 0, 0.35)' }} /> : null}
                  <span style={{ position: 'relative' }}>{playing ? <Icon name="pause" size={20} /> : <Icon name="music" size={20} color={song.color} />}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Txt v="Title/XS" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {song.title}
                  </Txt>
                  <Txt v="Caption" color={C.text3} style={{ whiteSpace: 'nowrap' }}>{`${song.artist}, ${song.length}`}</Txt>
                </div>
              </Tap>
              {playing ? (
                <Tap onClick={onUse} label="Use" style={{ padding: '8px 16px', borderRadius: 999, backgroundColor: C.lime, color: C.onLime, ...TYPE.Label }}>
                  Use
                </Tap>
              ) : (
                <Glyph d={BOOKMARK} size={20} color={C.text2} />
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
