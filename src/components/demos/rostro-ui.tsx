'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { geist, hostGrotesk } from './fonts'

/*
 * Rostro's dark app UI for the case-study demos. Sizes are the app's points, on a
 * 390 × 844 canvas. Fills, never strokes; pills for chips and buttons.
 */

// ---------- tokens ----------

/** Colours from tokens.ts. Lime takes black text; red only means record, delete and errors. */
export const C = {
  bg: '#0B0B0B',
  surface: '#161616',
  raised: '#202020',
  border: '#2E2E2E',
  text: '#FFFFFF',
  text2: '#9C9C9C',
  text3: '#646464',
  lime: '#DCFB6E',
  onLime: '#0B0B0B',
  limeSoft: '#2C3315',
  violet: '#B9A2FF',
  coral: '#FF8A5C',
  sky: '#7CCBFF',
  yellow: '#FFD23F',
  record: '#FF453A',
  errorSoft: '#3A1715',
  /** Behind bottom sheets. */
  dim: 'rgba(0, 0, 0, 0.62)',
  /** Over the camera: chips (REC), round controls, the script panel. */
  overChip: 'rgba(0, 0, 0, 0.7)',
  overControl: 'rgba(0, 0, 0, 0.55)',
  overPrompter: 'rgba(0, 0, 0, 0.2)',
} as const

/** Rostro AI's own colours (deep blue, blue, violet, lilac, soft pink, ice, lime glint). */
export const AI_COLORS = ['#2F5BFF', '#5B8CFF', '#8B7BFF', '#C28CF5', '#EE8FD2', '#9FD3FF', '#DDF3B4'] as const

/** Figma paint style Effects/Metal. */
export const METAL = 'linear-gradient(120deg, #FFFFFF 0%, #C4CAD1 30%, #F6F8FA 50%, #AEB5BE 78%, #ECEFF2 100%)'

/** The shared ease-out of the app and website. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const

const DISPLAY = hostGrotesk.style.fontFamily
const TEXT = geist.style.fontFamily
const ty = (family: string, weight: number, size: number, line: number, track = 0): CSSProperties => ({
  fontFamily: family,
  fontWeight: weight,
  fontSize: size,
  lineHeight: `${line}px`,
  letterSpacing: track,
})

/** The app's named text styles (size/line height in points). */
export const TYPE = {
  'Display/XL': ty(DISPLAY, 800, 52, 54, -1),
  'Display/M': ty(DISPLAY, 800, 44, 48, -0.8),
  'Display/L': ty(DISPLAY, 800, 40, 44, -0.6),
  'Display/S': ty(DISPLAY, 800, 32, 36, -0.5),
  'Display/XS': ty(DISPLAY, 800, 28, 32, -0.4),
  'Display/2XS': ty(DISPLAY, 800, 22, 26),
  'Title/L': ty(TEXT, 500, 30, 36, -0.4),
  'Title/M': ty(TEXT, 600, 22, 28),
  'Title/S': ty(TEXT, 600, 20, 26),
  'Title/XS': ty(TEXT, 600, 17, 22),
  Button: ty(TEXT, 600, 17, 22),
  Label: ty(TEXT, 600, 15, 20),
  'Label/S': ty(TEXT, 600, 13, 18),
  'Label/XS': ty(TEXT, 600, 12, 16),
  Tab: ty(TEXT, 500, 12, 16),
  'Body/L': ty(TEXT, 400, 18, 26),
  'Body/M': ty(TEXT, 400, 17, 24),
  'Body/S': ty(TEXT, 400, 16, 22),
  Caption: ty(TEXT, 400, 14, 20),
  'Caption/S': ty(TEXT, 400, 13, 18),
  'Caption/XS': ty(TEXT, 400, 12, 16),
  'Caption/2XS': ty(TEXT, 400, 11, 14),
  'Prompter/Current': ty(TEXT, 600, 26, 32),
  'Prompter/Line': ty(TEXT, 400, 20, 28),
} satisfies Record<string, CSSProperties>

export type TextVariant = keyof typeof TYPE

/** Text in one of the app's styles. Block by default; `as="span"` to sit inline. */
export function Txt({
  v = 'Body/M',
  color,
  as: El = 'div',
  className,
  style,
  children,
}: {
  v?: TextVariant
  color?: string
  as?: 'div' | 'span' | 'p'
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  return (
    <El className={className} style={{ margin: 0, ...TYPE[v], color, ...style }}>
      {children}
    </El>
  )
}

const abs: CSSProperties = { position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none' }
const reset: CSSProperties = {
  appearance: 'none',
  border: 0,
  margin: 0,
  padding: 0,
  font: 'inherit',
  color: 'inherit',
  textAlign: 'inherit',
  backgroundColor: 'transparent',
  cursor: 'pointer',
}
const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** A tappable element when it has `onClick` (so visitors can drive a demo), a plain box otherwise. */
function Press({ onClick, label, style, children }: { onClick?: () => void; label?: string; style: CSSProperties; children: ReactNode }) {
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} style={{ ...reset, ...style }}>
      {children}
    </button>
  ) : (
    <div style={style}>{children}</div>
  )
}

// ---------- keyframes (one shared stylesheet, hoisted and de-duplicated by React) ----------

const METAL_FLOW =
  'linear-gradient(120deg, #FFFFFF 0%, #C4CAD1 10%, #F6F8FA 17%, #AEB5BE 26%, #ECEFF2 33%, #E6E0FF 42%, #FFFFFF 50%, #C4CAD1 60%, #DCEFFF 67%, #AEB5BE 78%, #ECEFF2 88%, #FFFFFF 100%)'
const EDGE = (side: string) => `linear-gradient(to ${side}, #000, transparent var(--g))`
const CSS = `
@property --rui-a { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@keyframes rui-beam { to { --rui-a: 360deg; } }
@keyframes rui-spin { to { rotate: 360deg; } }
@keyframes rui-breathe { 0%, 100% { scale: 1; } 50% { scale: 1.06; } }
@keyframes rui-twist { 0% { rotate: 0deg; animation-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1); } 19.44% { rotate: 90deg; } 19.45%, 100% { rotate: 0deg; } }
@keyframes rui-twinkle { 0% { opacity: 0; animation-timing-function: cubic-bezier(0.37, 0, 0.63, 1); } 9.72% { opacity: 1; animation-timing-function: cubic-bezier(0.37, 0, 0.63, 1); } 19.44%, 100% { opacity: 0; } }
@keyframes rui-voice { from { transform: scale(0.98, 0.94); opacity: 0.85; } to { transform: scale(1.02, 1.08); opacity: 1; } }
@keyframes rui-work { from { opacity: 0.3; } to { opacity: 0.75; } }
@keyframes rui-fade { 50% { opacity: 0.15; } }
@keyframes rui-caret { 50% { opacity: 0; } }
@keyframes rui-shimmer { from { background-position: 100% 0; } to { background-position: 0% 0; } }
@keyframes rui-metal { from { background-position: 0% 50%; } to { background-position: 100% 50%; } }
.rui-beam-ring, .rui-beam-glow { position: absolute; inset: 0; border-radius: inherit; background: conic-gradient(from var(--rui-a), var(--rui-stops)); animation: rui-beam var(--rui-dur, 1.96s) linear infinite; }
.rui-beam-ring { padding: var(--rui-w, 1.5px); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
.rui-beam-glow { --g: min(28px, 30%); opacity: 0.45; -webkit-mask: ${EDGE('bottom')}, ${EDGE('top')}, ${EDGE('right')}, ${EDGE('left')}; mask: ${EDGE('bottom')} add, ${EDGE('top')} add, ${EDGE('right')} add, ${EDGE('left')}; }
.rui-thinking { background-image: linear-gradient(90deg, #646464 0%, #646464 35%, #FFFFFF 50%, #646464 65%, #646464 100%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: rui-shimmer 1.6s linear infinite; }
.rui-metal-text, .rui-metal-fill { background-image: ${METAL_FLOW}; background-size: 300% 100%; animation: rui-metal 5s ease-in-out infinite alternate; }
.rui-metal-text { -webkit-background-clip: text; background-clip: text; color: transparent; }
.rui-metal-fill { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.95); }
`

/** The kit's keyframes. Every animated piece renders it; React keeps one copy in the head. */
export function RuiStyles() {
  return (
    <style href="rostro-ui-kit" precedence="medium">
      {CSS}
    </style>
  )
}

// ---------- hooks ----------

/**
 * Counts to `value` whenever it changes, from wherever it was (credits 62 → 60, an export
 * 0 → 100). `progress` runs 0–1 during a count. Jumps straight there with Reduce Motion.
 */
export function useCountUp(value: number, ms = 800): { value: number; progress: number } {
  const reduce = useReducedMotion()
  const [s, setS] = useState({ v: value, p: 1 })
  const last = useRef(value)
  useEffect(() => {
    const from = last.current
    if (from === value) return
    let id = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = reduce ? 1 : Math.min(1, (t - t0) / ms)
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)))
      last.current = v
      setS({ v, p })
      if (p < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [value, ms, reduce])
  return { value: s.v, progress: s.p }
}

/**
 * How many of `total` units (letters, words, lines, percent) are showing, rising from 0 to
 * `total` over `ms` after `delay`. It restarts when `key` (or total/ms/delay) changes.
 * With `run: false` or Reduce Motion on, everything shows at once.
 */
export function useReveal(
  total: number,
  ms: number,
  { run = true, delay = 0, key = '' }: { run?: boolean; delay?: number; key?: string | number } = {},
): number {
  const reduce = useReducedMotion()
  const animate = run && !reduce && total > 0
  const id = `${key}|${total}|${ms}|${delay}|${animate}`
  const [s, setS] = useState({ id, n: 0 })
  useEffect(() => {
    if (!animate) return
    const t0 = performance.now() + delay
    let raf = 0
    let shown = -1
    const tick = (t: number) => {
      const n = t < t0 ? 0 : Math.min(total, Math.ceil(((t - t0) / ms) * total))
      if (n !== shown) {
        shown = n
        setS({ id, n })
      }
      if (n < total) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [animate, id, total, ms, delay])
  if (!animate) return total
  return s.id === id ? s.n : 0
}

// ---------- icons ----------

/* Path data from the app's icon set (assets/icons, 24 grid, 1.75 stroke, round caps and joins). */
const PATHS = {
  coins: 'M15 9C15 12.31 12.31 15 9 15C5.69 15 3 12.31 3 9C3 5.69 5.69 3 9 3C12.31 3 15 5.69 15 9Z M15.5 9.5C16.69 9.5 17.85 9.85 18.83 10.51C19.82 11.17 20.59 12.11 21.04 13.2C21.5 14.3 21.62 15.51 21.38 16.67C21.15 17.83 20.58 18.9 19.74 19.74C18.9 20.58 17.83 21.15 16.67 21.38C15.51 21.62 14.3 21.5 13.2 21.04C12.11 20.59 11.17 19.82 10.51 18.83C9.85 17.85 9.5 16.69 9.5 15.5',
  sparkle: 'M12 2.55L14.43 9.57L21.45 12L14.43 14.43L12 21.45L9.57 14.43L2.55 12L9.57 9.57L12 2.55Z',
  mic: 'M12 3C13.66 3 15 4.34 15 6V11C15 12.66 13.66 14 12 14C10.34 14 9 12.66 9 11V6C9 4.34 10.34 3 12 3Z M5 11C5 12.86 5.74 14.64 7.05 15.95C8.36 17.26 10.14 18 12 18M12 18C13.86 18 15.64 17.26 16.95 15.95C18.26 14.64 19 12.86 19 11M12 18V21',
  plus: 'M12 5V19 M5 12H19',
  minus: 'M5 12H19',
  'chevron-right': 'M9 5L16 12L9 19',
  'chevron-down': 'M6 9L12 15L18 9',
  close: 'M6 6L18 18M18 6L6 18',
  play: 'M10.11 17.93L16.5 13.66C17.69 12.87 17.69 11.13 16.5 10.34L10.11 6.07C8.78 5.19 7 6.14 7 7.74V16.26C7 17.86 8.78 18.81 10.11 17.93Z',
  pause: 'M8 5V19 M16 5V19',
  stop: 'M8 18H16C17.1 18 18 17.1 18 16V8C18 6.9 17.1 6 16 6H8C6.9 6 6 6.9 6 8V16C6 17.1 6.9 18 8 18Z',
  flip: 'M5 12C5 8.13 8.13 5 12 5C14.13 5 16.04 5.95 17.32 7.46 M18 4.5V8H14.5 M19 12C19 15.87 15.87 19 12 19C9.87 19 7.96 18.05 6.68 16.54 M6 19.5V16H9.5',
  split: 'M12 3V21 M5 8L9 12L5 16 M19 8L15 12L19 16',
  trim: 'M8 4H6C4.9 4 4 4.9 4 6V18C4 19.1 4.9 20 6 20H8 M16 4H18C19.1 4 20 4.9 20 6V18C20 19.1 19.1 20 18 20H16',
  captions: 'M5 18H19C20.1 18 21 17.1 21 16V8C21 6.9 20.1 6 19 6H5C3.9 6 3 6.9 3 8V16C3 17.1 3.9 18 5 18Z M7 12H11 M13 12H17 M7 15H14',
  music: 'M9 18V6.69C9 5.72 9.71 4.88 10.67 4.72L18.67 3.39C19.89 3.18 21 4.13 21 5.36V16 M9 18C9 19.66 7.66 21 6 21C4.34 21 3 19.66 3 18C3 16.34 4.34 15 6 15C7.66 15 9 16.34 9 18Z M21 16C21 17.66 19.66 19 18 19C16.34 19 15 17.66 15 16C15 14.34 16.34 13 18 13C19.66 13 21 14.34 21 16Z',
  speed: 'M8 16C8 17.1 7.1 18 6 18C4.9 18 4 17.1 4 16C4 14.9 4.9 14 6 14C7.1 14 8 14.9 8 16Z M14 16V12C14 10.9 13.1 10 12 10C10.9 10 10 10.9 10 12V16C10 17.1 10.9 18 12 18C13.1 18 14 17.1 14 16Z M20 16V7C20 5.9 19.1 5 18 5C16.9 5 16 5.9 16 7V16C16 17.1 16.9 18 18 18C19.1 18 20 17.1 20 16Z',
  trash: 'M4 7H20 M9 7V5C9 4.4 9.4 4 10 4H14C14.6 4 15 4.4 15 5V7 M6 7L7 19C7.1 19.6 7.5 20 8.1 20H15.9C16.5 20 16.9 19.6 17 19L18 7 M10 11V16 M14 11V16',
  undo: 'M8.5 4.5L4 9L8.5 13.5 M4 9H14.25C17.42 9 20 11.46 20 14.5C20 17.54 17.42 20 14.25 20H9',
  redo: 'M15.5 4.5L20 9L15.5 13.5 M20 9H9.75C6.58 9 4 11.46 4 14.5C4 17.54 6.58 20 9.75 20H15',
  check: 'M5 12.5L9.5 17L19 7.5',
  share: 'M12 15V3 M7 8L10.59 4.41C11.37 3.63 12.63 3.63 13.41 4.41L17 8 M5 12V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V12',
  copy: 'M5 21H14C15.1 21 16 20.1 16 19V10C16 8.9 15.1 8 14 8H5C3.9 8 3 8.9 3 10V19C3 20.1 3.9 21 5 21Z M8 8V5C8 3.9 8.9 3 10 3H19C20.1 3 21 3.9 21 5V14C21 15.1 20.1 16 19 16H16',
  flag: 'M5 21V3 M5 4H14.91C16.58 4 17.49 5.95 16.46 7.26C15.9 7.98 15.9 9.02 16.46 9.74C17.49 11.05 16.58 13 14.91 13H5',
  globe: 'M21 12C21 16.97 16.97 21 12 21C7.03 21 3 16.97 3 12C3 7.03 7.03 3 12 3C16.97 3 21 7.03 21 12Z M3 12H21M15.28 12C15.28 9.51 14.61 7.08 13.37 4.95C12.74 3.87 11.26 3.87 10.63 4.95C9.39 7.08 8.72 9.51 8.72 12C8.72 14.49 9.39 16.92 10.63 19.05C11.26 20.13 12.74 20.13 13.37 19.05C14.61 16.92 15.28 14.49 15.28 12Z',
  camera: 'M5 19H19C20.1 19 21 18.1 21 17V10C21 8.9 20.1 8 19 8H18.07C17.4 8 16.78 7.67 16.41 7.11L15.59 5.89C15.22 5.33 14.6 5 13.93 5H10.07C9.4 5 8.78 5.33 8.41 5.89L7.59 7.11C7.22 7.67 6.6 8 5.93 8H5C3.9 8 3 8.9 3 10V17C3 18.1 3.9 19 5 19Z M15.5 13C15.5 14.93 13.93 16.5 12 16.5C10.07 16.5 8.5 14.93 8.5 13C8.5 11.07 10.07 9.5 12 9.5C13.93 9.5 15.5 11.07 15.5 13Z',
  home: 'M5 21H19C20.1 21 21 20.1 21 19V11.98C21 11.36 20.72 10.78 20.23 10.4L13.23 4.96C12.51 4.39 11.49 4.39 10.77 4.96L3.77 10.4C3.28 10.78 3 11.36 3 11.98V19C3 20.1 3.9 21 5 21Z M10 21V17C10 15.9 10.9 15 12 15C13.1 15 14 15.9 14 17V21',
  script: 'M7 21H17C18.1 21 19 20.1 19 19V7.83C19 7.3 18.79 6.79 18.41 6.41L15.59 3.59C15.21 3.21 14.7 3 14.17 3H7C5.9 3 5 3.9 5 5V19C5 20.1 5.9 21 7 21Z M8 11H16 M8 15H16 M8 7H12',
  library: 'M5 10H8C9.1 10 10 9.1 10 8V5C10 3.9 9.1 3 8 3H5C3.9 3 3 3.9 3 5V8C3 9.1 3.9 10 5 10Z M16 10H19C20.1 10 21 9.1 21 8V5C21 3.9 20.1 3 19 3H16C14.9 3 14 3.9 14 5V8C14 9.1 14.9 10 16 10Z M5 21H8C9.1 21 10 20.1 10 19V16C10 14.9 9.1 14 8 14H5C3.9 14 3 14.9 3 16V19C3 20.1 3.9 21 5 21Z M16 21H19C20.1 21 21 20.1 21 19V16C21 14.9 20.1 14 19 14H16C14.9 14 14 14.9 14 16V19C14 20.1 14.9 21 16 21Z',
  profile: 'M10 11H14C15.1 11 16 10.1 16 9V5C16 3.9 15.1 3 14 3H10C8.9 3 8 3.9 8 5V9C8 10.1 8.9 11 10 11Z M4 21V18C4 16.9 4.9 16 6 16H18C19.1 16 20 16.9 20 18V21',
  'arrow-left': 'M19 12H5M11 18L5 12L11 6',
  'arrow-up': 'M12 19V5M6 11L12 5L18 11',
  link: 'M10 8H6C4.9 8 4 8.9 4 10V14C4 15.1 4.9 16 6 16H10 M14 8H18C19.1 8 20 8.9 20 10V14C20 15.1 19.1 16 18 16H14 M8 12H16',
  'sound-fx': 'M8 17V5L12.5 6.2 M8 17C8 18.38 6.88 19.5 5.5 19.5C4.12 19.5 3 18.38 3 17C3 15.62 4.12 14.5 5.5 14.5C6.88 14.5 8 15.62 8 17Z M17.5 6C17.5 9.2 18.3 10 21.5 10C18.3 10 17.5 10.8 17.5 14C17.5 10.8 16.7 10 13.5 10C16.7 10 17.5 9.2 17.5 6Z',
  extract: 'M5 5.5H13C14.1 5.5 15 6.4 15 7.5V16.5C15 17.6 14.1 18.5 13 18.5H5C3.9 18.5 3 17.6 3 16.5V7.5C3 6.4 3.9 5.5 5 5.5Z M18 12H21.5 M19.5 10L21.5 12L19.5 14 M7.5 10L11 12L7.5 14V10Z',
  'audio-file': 'M14 3H7C5.9 3 5 3.9 5 5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V8L14 3Z M14 3V8H19 M11 17.5V11.5L15 10.5 M9.5 19C10.33 19 11 18.33 11 17.5C11 16.67 10.33 16 9.5 16C8.67 16 8 16.67 8 17.5C8 18.33 8.67 19 9.5 19Z',
  'trend-up': 'M3 17L9 11L13 15L21 7 M15 7H21V13',
  trending: 'M3 17L9 11L13 15L21 7M21 13V7H15',
  hook: 'M16 7.25V14.5C16 17.54 13.54 20 10.5 20C7.46 20 5 17.54 5 14.5V11L8.5 14',
  search: 'M18 11C18 14.87 14.87 18 11 18C7.13 18 4 14.87 4 11C4 7.13 7.13 4 11 4C14.87 4 18 7.13 18 11Z M20 20L16 16',
  history: 'M5 12A7 7 0 1 0 12 5A7.58 7.58 0 0 0 6.76 7.13L5 8.89 M5 5V8.89H8.89 M12 8.11V12L15.11 13.56',
  more: 'M5 12H6 M12 12H13 M18 12H19',
  volume: 'M4 9.5H7.5L12.5 5.5V18.5L7.5 14.5H4V9.5Z M16 9.5C17.2 10.9 17.2 13.1 16 14.5 M18.8 6.8C21.4 9.8 21.4 14.2 18.8 17.2',
  text: 'M5 6H19 M12 6V19',
  eye: 'M2.5 12C4.5 7.5 8 5 12 5C16 5 19.5 7.5 21.5 12C19.5 16.5 16 19 12 19C8 19 4.5 16.5 2.5 12Z M15 12C15 13.66 13.66 15 12 15C10.34 15 9 13.66 9 12C9 10.34 10.34 9 12 9C13.66 9 15 10.34 15 12Z',
  edit: 'M4 20H8L18.5 9.5C19.6 8.4 19.6 6.6 18.5 5.5C17.4 4.4 15.6 4.4 14.5 5.5L4 16V20Z M13 7L17 11',
  download: 'M12 4V15 M7 10L10.59 13.59C11.37 14.37 12.63 14.37 13.41 13.59L17 10 M5 20H19',
  utensils: 'M4 3V8C4 8.8 4.32 9.56 4.88 10.12C5.44 10.68 6.2 11 7 11M7 11C7.8 11 8.56 10.68 9.12 10.12C9.68 9.56 10 8.8 10 8V3M7 11V21M17 21V11M17 11V7.83C17 6.05 15.05 5.38 14.53 7.09C14.34 7.69 14.21 8.32 14.12 9C13.98 10.1 14.9 11 16 11H17Z',
} as const

const TIKTOK =
  'M12.62 2.42C13.67 2.4 14.71 2.41 15.75 2.4C15.81 3.62 16.25 4.87 17.15 5.74C18.04 6.62 19.31 7.03 20.54 7.17V10.39C19.39 10.35 18.23 10.11 17.18 9.62C16.72 9.41 16.3 9.14 15.88 8.87C15.88 11.21 15.89 13.54 15.87 15.87C15.8 16.99 15.44 18.1 14.79 19.02C13.74 20.56 11.92 21.56 10.06 21.59C8.92 21.66 7.77 21.34 6.8 20.77C5.18 19.82 4.04 18.07 3.88 16.2C3.86 15.8 3.85 15.4 3.87 15.01C4.01 13.49 4.76 12.03 5.93 11.04C7.26 9.89 9.12 9.34 10.85 9.66C10.87 10.85 10.82 12.03 10.82 13.22C10.03 12.96 9.1 13.03 8.4 13.51C7.9 13.84 7.52 14.34 7.32 14.91C7.15 15.32 7.2 15.77 7.2 16.2C7.4 17.51 8.66 18.62 10 18.5C10.9 18.49 11.76 17.97 12.22 17.21C12.37 16.94 12.54 16.67 12.55 16.36C12.63 14.93 12.6 13.5 12.6 12.07C12.61 8.85 12.6 5.63 12.62 2.42Z'

/** Brand marks drawn in their own colours, as the app's PlatformLogo. */
const LOGOS = {
  tiktok: (
    <>
      <path d={TIKTOK} fill="#25F4EE" transform="translate(-0.72 -0.56)" />
      <path d={TIKTOK} fill="#FE2C55" transform="translate(0.72 0.56)" />
      <path d={TIKTOK} fill="#FFFFFF" />
    </>
  ),
  instagram: (
    <>
      <defs>
        <linearGradient id="rui-ig" x1="1" y1="23" x2="23" y2="1" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEDA75" />
          <stop offset="0.28" stopColor="#FA7E1E" />
          <stop offset="0.55" stopColor="#D62976" />
          <stop offset="0.8" stopColor="#962FBF" />
          <stop offset="1" stopColor="#4F5BD5" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="6.5" fill="url(#rui-ig)" />
      <rect x="5.5" y="5.5" width="13" height="13" rx="4" strokeWidth="1.8" stroke="#fff" fill="none" />
      <circle cx="12" cy="12" r="3" strokeWidth="1.8" stroke="#fff" fill="none" />
      <circle cx="15.8" cy="8.2" r="0.9" fill="#fff" />
    </>
  ),
  youtube: (
    <>
      <path d="M18.5 4.5H5.5C3.01 4.5 1 6.51 1 9V15C1 17.49 3.01 19.5 5.5 19.5H18.5C20.99 19.5 23 17.49 23 15V9C23 6.51 20.99 4.5 18.5 4.5Z" fill="#FF0000" />
      <path d="M10 8.6V15.4L15.8 12L10 8.6Z" fill="#fff" />
    </>
  ),
  shorts: (
    <>
      <path d="M17.77 10.32C17 10 16.57 9.82 16.57 9.82L18 9.06C19.84 8.1 20.53 5.83 19.56 4C18.59 2.17 16.32 1.47 14.49 2.44L6 6.94C4.71 7.62 3.93 8.98 4 10.43C4.07 11.85 4.93 13.1 6.22 13.68C6.25 13.69 7.42 14.18 7.42 14.18L6 14.93C4.17 15.9 3.47 18.17 4.44 20C5.41 21.83 7.68 22.53 9.51 21.56L18.01 17.06C19.3 16.38 20.07 15.02 20 13.57C19.93 12.15 19.06 10.89 17.77 10.32Z" fill="#FF0000" />
      <path d="M10 14.65V9.35L15 12L10 14.65Z" fill="#fff" />
    </>
  ),
}

export type PlatformName = keyof typeof LOGOS
export type IconName = keyof typeof PATHS | PlatformName | 'record'

/** The app's rounded line icons, plus the platform logos and a filled record dot. */
export function Icon({ name, size = 24, color = 'currentColor', style }: { name: IconName; size?: number; color?: string; style?: CSSProperties }) {
  const box: CSSProperties = { display: 'block', flexShrink: 0, ...style }
  if (name === 'record')
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={box}>
        <circle cx="12" cy="12" r="8" fill={color === 'currentColor' ? C.record : color} />
      </svg>
    )
  if (name in LOGOS)
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={box}>
        {LOGOS[name as PlatformName]}
      </svg>
    )
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={name === 'more' ? 2.5 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={box}
    >
      <path d={PATHS[name as keyof typeof PATHS]} />
    </svg>
  )
}

// ---------- screen chrome ----------

/** The iPhone status bar: "9:41" and the signal, wifi and battery glyphs. */
export function StatusBar({ time = '9:41', color = '#FFFFFF' }: { time?: string; color?: string }) {
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 54, zIndex: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 32px 0 48px', color, pointerEvents: 'none' }}>
      <span style={{ fontFamily: '-apple-system, BlinkMacSystemFont, system-ui, sans-serif', fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{time}</span>
      <svg width="78" height="13" viewBox="0 0 78 13" fill={color} aria-hidden="true">
        <path d="M2 8.5H1A1 1 0 0 0 0 9.5V11.5A1 1 0 0 0 1 12.5H2A1 1 0 0 0 3 11.5V9.5A1 1 0 0 0 2 8.5Z M7 6H6A1 1 0 0 0 5 7V11.5A1 1 0 0 0 6 12.5H7A1 1 0 0 0 8 11.5V7A1 1 0 0 0 7 6Z M12 3.5H11A1 1 0 0 0 10 4.5V11.5A1 1 0 0 0 11 12.5H12A1 1 0 0 0 13 11.5V4.5A1 1 0 0 0 12 3.5Z M17 1H16A1 1 0 0 0 15 2V11.5A1 1 0 0 0 16 12.5H17A1 1 0 0 0 18 11.5V2A1 1 0 0 0 17 1Z" />
        <path d="M24.6 4.9A10.5 10.5 0 0 1 39.4 4.9 M27.5 7.8A6.2 6.2 0 0 1 36.5 7.8" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
        <circle cx="32" cy="10.9" r="1.5" />
        <rect x="49.5" y="1" width="23" height="11" rx="3.2" fill="none" stroke={color} strokeOpacity="0.4" />
        <rect x="51.5" y="3" width="19" height="7" rx="1.6" />
        <path d="M74 4.6V8.4C74.8 8.1 75.3 7.4 75.3 6.5C75.3 5.6 74.8 4.9 74 4.6Z" fillOpacity="0.4" />
      </svg>
    </div>
  )
}

/** The phone's home indicator bar. */
export function HomeIndicator({ color = '#FFFFFF' }: { color?: string }) {
  return <div aria-hidden="true" style={{ position: 'absolute', left: '50%', bottom: 8, width: 134, height: 5, marginLeft: -67, borderRadius: 3, backgroundColor: color, zIndex: 41, pointerEvents: 'none' }} />
}

/**
 * The 390 × 844 phone screen every Rostro demo draws in: ink ground, Geist, the status bar
 * and the home indicator. Lay children out absolutely in canvas px.
 */
export function RostroScreen({
  children,
  bg = C.bg,
  statusBar = true,
  homeIndicator = true,
  time,
  style,
}: {
  children?: ReactNode
  bg?: string
  statusBar?: boolean
  homeIndicator?: boolean
  time?: string
  style?: CSSProperties
}) {
  return (
    <div style={{ position: 'relative', width: 390, height: 844, overflow: 'hidden', backgroundColor: bg, color: C.text, fontFamily: TEXT, ...style }}>
      <RuiStyles />
      {children}
      {statusBar ? <StatusBar time={time} /> : null}
      {homeIndicator ? <HomeIndicator /> : null}
    </div>
  )
}

/** A tab's big title (Home's "Hi, Sia" in Display/L) with an accessory such as the credit chip. */
export function PageTitle({ title, accessory, top = 54 }: { title: string; accessory?: ReactNode; top?: number }) {
  return (
    <div style={{ position: 'absolute', top: top + 16, left: 0, right: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px' }}>
      <Txt v="Display/L" style={{ flex: 1, whiteSpace: 'nowrap' }}>
        {title}
      </Txt>
      {accessory}
    </div>
  )
}

/** Figma "Header" (52 tall): back arrow or close, a centred Title/S, and a right slot (or a lime pill action like the editor's Export). */
export function Header({
  title,
  left,
  right,
  action,
  top = 54,
  onLeft,
}: {
  title?: string
  left?: 'back' | 'close' | null
  right?: ReactNode
  action?: { label: string; pill?: boolean; onClick?: () => void }
  top?: number
  onLeft?: () => void
}) {
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, height: 52, display: 'flex', alignItems: 'center', padding: '0 16px' }}>
      <div style={{ width: action?.pill ? 100 : 56, display: 'flex' }}>{left ? <IconButton icon={left === 'back' ? 'arrow-left' : 'close'} onClick={onLeft} style={{ marginLeft: -10 }} /> : null}</div>
      <Txt v="Title/S" style={{ flex: 1, textAlign: 'center', whiteSpace: 'nowrap' }}>
        {title}
      </Txt>
      <div style={{ width: action?.pill ? 100 : 56, display: 'flex', justifyContent: 'flex-end' }}>
        {action ? (
          <Press onClick={action.onClick} style={action.pill ? { height: 34, padding: '0 20px', borderRadius: 999, backgroundColor: C.lime, color: C.onLime, display: 'flex', alignItems: 'center', ...TYPE.Label } : { ...TYPE.Label, color: C.text2 }}>
            {action.label}
          </Press>
        ) : (
          right
        )}
      </div>
    </div>
  )
}

export type TabName = 'home' | 'scripts' | 'library' | 'profile'

/** Home, Scripts, the raised red record button, Library, Profile. Edge to edge, square, on surface. */
export function TabBar({ active = 'home', onTab, onRecord }: { active?: TabName | null; onTab?: (tab: TabName) => void; onRecord?: () => void }) {
  const tab = (name: TabName, icon: IconName, label: string) => (
    <Press key={name} onClick={onTab ? () => onTab(name) : undefined} label={label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, paddingTop: 8, color: active === name ? C.lime : C.text3 }}>
      <Icon name={icon} />
      <span style={TYPE.Tab}>{label}</span>
    </Press>
  )
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 20 }}>
      <div style={{ display: 'flex', height: 86, paddingBottom: 34, backgroundColor: C.surface, borderTop: `1px solid ${C.border}`, boxSizing: 'border-box' }}>
        {tab('home', 'home', 'Home')}
        {tab('scripts', 'script', 'Scripts')}
        <div style={{ flex: 1 }} />
        {tab('library', 'library', 'Library')}
        {tab('profile', 'profile', 'Profile')}
      </div>
      <Press onClick={onRecord} label="Record" style={{ position: 'absolute', top: -20, left: '50%', marginLeft: -30, width: 60, height: 60, borderRadius: 999, backgroundColor: C.record, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.text }}>
        <Icon name="camera" size={28} />
      </Press>
    </div>
  )
}

/**
 * The shared bottom sheet: dims the screen (black 62%) and slides up over 220 ms, 32 top
 * corners, grabber, Title/S and description. `floating` is the Record sheet (8 in, all
 * corners round). Put it inside RostroScreen.
 */
export function Sheet({
  open,
  title,
  description,
  smallDescription,
  large,
  floating,
  dim = true,
  children,
  style,
}: {
  open: boolean
  title?: string
  description?: string
  smallDescription?: boolean
  large?: boolean
  floating?: boolean
  dim?: boolean
  children?: ReactNode
  style?: CSSProperties
}) {
  const reduce = useReducedMotion()
  const t = { duration: reduce ? 0 : 0.22, ease: EASE_OUT }
  const panel: CSSProperties = floating
    ? { left: 8, right: 8, bottom: 34, borderRadius: 32, padding: '0 16px 16px' }
    : { left: 0, right: 0, bottom: 0, borderRadius: '32px 32px 0 0', padding: '0 24px 34px' }
  return (
    <>
      <AnimatePresence>
        {open && dim ? <motion.div key="dim" style={{ position: 'absolute', inset: 0, zIndex: 30, backgroundColor: C.dim }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t} /> : null}
      </AnimatePresence>
      <AnimatePresence>
        {open ? (
          <motion.div
            key="sheet"
            style={{ position: 'absolute', zIndex: 31, display: 'flex', flexDirection: 'column', gap: 16, backgroundColor: C.surface, boxSizing: 'border-box', ...panel, ...style }}
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            exit={{ y: '110%' }}
            transition={t}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: large ? 16 : 6, paddingTop: 8, paddingInline: floating ? 8 : 0 }}>
              <div style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 999, backgroundColor: C.border, marginBottom: 12 }} />
              {title ? <Txt v={large ? 'Title/L' : 'Title/S'}>{title}</Txt> : null}
              {description ? (
                <Txt v={smallDescription ? 'Caption/XS' : 'Body/S'} color={C.text2} style={{ marginTop: -2 }}>
                  {description}
                </Txt>
              ) : null}
            </div>
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}

// ---------- controls ----------

const CHIP = {
  default: { height: 32, padding: '0 12px', type: TYPE.Label },
  medium: { height: 34, padding: '0 12px', type: TYPE.Label },
  small: { height: 28, padding: '0 10px', type: TYPE['Label/S'] },
}

/** A filter chip. Selected is a lime fill with black text (or white, for period toggles), never a border. */
export function Chip({
  label,
  selected = false,
  size = 'default',
  selectedFill = 'lime',
  onClick,
}: {
  label: string
  selected?: boolean
  size?: keyof typeof CHIP
  selectedFill?: 'lime' | 'white'
  onClick?: () => void
}) {
  const s = CHIP[size]
  return (
    <Press onClick={onClick} style={{ height: s.height, padding: s.padding, borderRadius: 999, display: 'inline-flex', alignItems: 'center', flexShrink: 0, whiteSpace: 'nowrap', backgroundColor: selected ? (selectedFill === 'lime' ? C.lime : C.text) : C.raised, color: selected ? C.onLime : C.text, transition: 'background-color 200ms ease-out, color 200ms ease-out', ...s.type }}>
      {label}
    </Press>
  )
}

/** A plain pill box for anything round-ended: overlay chips, the Canvas chip, counters. */
export function Pill({ children, fill = C.raised, color, height = 32, px = 12, gap = 6, style }: { children: ReactNode; fill?: string; color?: string; height?: number; px?: number; gap?: number; style?: CSSProperties }) {
  return <div style={{ height, padding: `0 ${px}px`, gap, borderRadius: 999, display: 'inline-flex', alignItems: 'center', flexShrink: 0, whiteSpace: 'nowrap', backgroundColor: fill, color, boxSizing: 'border-box', ...TYPE.Label, ...style }}>{children}</div>
}

const TAGS = {
  lime: [C.lime, C.onLime],
  violet: [C.violet, C.onLime],
  coral: [C.coral, C.onLime],
  sky: [C.sky, C.onLime],
  yellow: [C.yellow, C.onLime],
  grey: [C.raised, C.text],
  limeSoft: [C.limeSoft, C.lime],
} as const

/** Figma "Tag": Label/S on a pill (5/10 padding); with an icon it is a size larger. `metal` for reward moments. */
export function Tag({ text, color = 'grey', icon }: { text: string; color?: keyof typeof TAGS | 'metal'; icon?: IconName }) {
  const [fill, ink] = color === 'metal' ? [undefined, C.onLime] : TAGS[color]
  return (
    <div className={color === 'metal' ? 'rui-metal-fill' : undefined} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: icon ? '6px 12px 6px 10px' : '5px 10px', borderRadius: 999, flexShrink: 0, whiteSpace: 'nowrap', backgroundColor: fill, color: ink, ...(icon ? TYPE.Label : TYPE['Label/S']) }}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {text}
    </div>
  )
}

const BUTTONS = {
  white: [C.text, C.onLime],
  lime: [C.lime, C.onLime],
  raised: [C.raised, C.text],
  dark: [C.bg, C.text],
  red: [C.record, C.text],
} as const
export type ButtonVariant = keyof typeof BUTTONS | 'metal'

/**
 * The app's 56 pill button. Variants: `white` (primary), `lime` (accent), `raised`
 * (Figma "outline", a #202020 fill), `dark` (#0B0B0B, e.g. "Change length or tone" on a card),
 * `red`, and `metal` (paywalls and rewards only). `subLabel` is the small line under the
 * label ("2 credits", with `subIcon="sparkle"`). `pressed` shows the press state.
 */
export function Button({
  label,
  variant = 'white',
  icon,
  subLabel,
  subIcon,
  height = 56,
  pressed,
  disabled,
  beam,
  onClick,
  style,
}: {
  label: ReactNode
  variant?: ButtonVariant
  icon?: IconName
  subLabel?: string
  subIcon?: IconName
  height?: number
  pressed?: boolean
  disabled?: boolean
  /** Run the Border beam round it (the "button" kind for AI actions). */
  beam?: boolean
  onClick?: () => void
  style?: CSSProperties
}) {
  const [fill, ink] = variant === 'metal' ? [undefined, C.onLime] : BUTTONS[variant]
  return (
    <div className={variant === 'metal' ? 'rui-metal-fill' : undefined} style={{ position: 'relative', height, borderRadius: 999, backgroundColor: fill, color: ink, opacity: disabled ? 0.4 : pressed ? 0.85 : 1, transform: pressed ? 'scale(0.98)' : undefined, transition: 'transform 120ms ease-out, opacity 120ms ease-out, background-color 200ms ease-out', flexShrink: 0, ...style }}>
      <Press onClick={onClick} style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, padding: '0 16px', boxSizing: 'border-box' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', ...TYPE.Button }}>
          {icon ? <Icon name={icon} size={18} /> : null}
          {label}
        </span>
        {subLabel ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, opacity: 0.7, ...TYPE['Caption/XS'] }}>
            {subIcon ? <Icon name={subIcon} size={12} /> : null}
            {subLabel}
          </span>
        ) : null}
      </Press>
      {beam ? <BorderBeam /> : null}
    </div>
  )
}

/** An icon in a 44 touch box, or on a round fill (`fill` = its diameter): raised grey, or dark over the camera. */
export function IconButton({ icon, size = 24, fill, tone = 'raised', color, label, onClick, style }: { icon: IconName; size?: number; fill?: number; tone?: 'raised' | 'overlay' | 'surface'; color?: string; label?: string; onClick?: () => void; style?: CSSProperties }) {
  const d = fill ?? 44
  const bg = fill ? (tone === 'overlay' ? C.overControl : tone === 'surface' ? C.surface : C.raised) : undefined
  return (
    <Press onClick={onClick} label={label} style={{ width: d, height: d, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: bg, color: color ?? C.text, ...style }}>
      <Icon name={icon} size={size} />
    </Press>
  )
}

/** The credit chip on Home and in Rostro AI's header ("62 credits"). The number counts when it changes, with a small pop. */
export function CreditChip({ credits, onClick }: { credits: number; onClick?: () => void }) {
  const { value, progress } = useCountUp(credits, 900)
  const pop = progress < 1 ? 1 + 0.08 * Math.sin(Math.PI * progress) : 1
  return (
    <Press onClick={onClick} label={`${credits} credits`} style={{ height: 36, padding: '0 12px 0 10px', gap: 6, borderRadius: 999, display: 'inline-flex', alignItems: 'center', flexShrink: 0, backgroundColor: C.raised, color: C.text, transform: `scale(${pop})`, ...TYPE.Label }}>
      <Icon name="coins" size={16} />
      <span style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value === 1 ? '1 credit' : `${value} credits`}</span>
    </Press>
  )
}

function Flag({ code }: { code: 'US' | 'NG' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block', borderRadius: 4 }}>
      {code === 'NG' ? (
        <>
          <rect width="16" height="16" fill="#fff" />
          <rect width="5.33" height="16" fill="#008751" />
          <rect x="10.67" width="5.33" height="16" fill="#008751" />
        </>
      ) : (
        <>
          <rect width="16" height="16" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={i * 1.23} width="16" height="1.23" fill="#B22234" />
          ))}
          <rect width="7" height="8.6" fill="#3C3B6E" />
        </>
      )}
    </svg>
  )
}

/** The Region chip after the niche chips: a flag (or globe) with "US", "NG" or "World", and a chevron. */
export function RegionChip({ code = 'US', onClick }: { code?: 'US' | 'NG' | 'World'; onClick?: () => void }) {
  return (
    <Press onClick={onClick} label={`Region, ${code}`} style={{ height: 28, padding: '0 8px', gap: 6, borderRadius: 999, display: 'inline-flex', alignItems: 'center', flexShrink: 0, backgroundColor: C.raised, color: C.text, ...TYPE['Label/S'] }}>
      {code === 'World' ? <Icon name="globe" size={16} /> : <Flag code={code} />}
      {code}
      <Icon name="chevron-down" size={14} />
    </Press>
  )
}

/** Home's link bar: "Paste a post link" with a lime Paste chip (48 tall). */
export function LinkBar({ value, onPaste }: { value?: string; onPaste?: () => void }) {
  return (
    <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px 0 14px', borderRadius: 999, backgroundColor: C.raised }}>
      <Icon name="link" size={18} color={C.text2} />
      <Txt v="Body/S" color={value ? C.text : C.text3} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {value || 'Paste a post link'}
      </Txt>
      <Chip size="small" label="Paste" selected onClick={onPaste} />
    </div>
  )
}

/** Figma "Segmented control": a 36 raised pill; the chosen option is a white pill that slides over (200 ms). */
export function SegmentedControl({ options, value, onChange }: { options: readonly string[]; value: number; onChange?: (i: number) => void }) {
  const w = 100 / options.length
  return (
    <div style={{ position: 'relative', height: 36, padding: '0 3px', borderRadius: 999, backgroundColor: C.raised, display: 'flex', alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${value * w}% - ${(value * 6) / options.length}px)`, width: `calc(${w}% - ${6 / options.length}px)`, borderRadius: 999, backgroundColor: C.text, transition: 'left 200ms ease-out' }} />
      {options.map((o, i) => (
        <Press key={o} onClick={onChange ? () => onChange(i) : undefined} style={{ position: 'relative', flex: 1, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap', color: i === value ? C.onLime : C.text, transition: 'color 200ms ease-out', ...TYPE.Label }}>
          {o}
        </Press>
      ))}
    </div>
  )
}

/** Figma "Toggle": 40 × 24; on is lime with a black knob, off is raised with a grey knob. */
export function Toggle({ on }: { on: boolean }) {
  return (
    <div style={{ width: 40, height: 24, borderRadius: 999, flexShrink: 0, position: 'relative', backgroundColor: on ? C.lime : C.raised, transition: 'background-color 200ms ease-out' }}>
      <div style={{ position: 'absolute', top: 3, left: 3, width: 18, height: 18, borderRadius: 999, backgroundColor: on ? C.onLime : C.text2, transform: `translateX(${on ? 16 : 0}px)`, transition: 'transform 200ms ease-out, background-color 200ms ease-out' }} />
    </div>
  )
}

/** "REC 0:12" over the camera: a dark 36 pill. Recording has a red dot that fades gently; Paused has a yellow pause and yellow text. */
export function RecChip({ state = 'recording', label }: { state?: 'starting' | 'recording' | 'paused'; label: string }) {
  const paused = state === 'paused'
  return (
    <Pill fill={C.overChip} height={36} gap={8} color={paused ? C.yellow : C.text}>
      {state === 'recording' ? <span style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: C.record, animation: 'rui-fade 1.2s ease-in-out infinite' }} /> : null}
      {paused ? <Icon name="pause" size={14} /> : null}
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{label}</span>
    </Pill>
  )
}

/** A small lime confirmation ("Captions added", "Caption copied"). */
export function Toast({ text }: { text: string }) {
  return (
    <Pill fill={C.lime} color={C.onLime} height={36} gap={8} style={{ padding: '8px 12px' }}>
      <Icon name="check" size={16} />
      {text}
    </Pill>
  )
}

/** Figma "Idea card" (Home 8.1): 76 tall, faded rank, 34 × 60 thumbnail with its app's logo, title, lime growth, grey views. */
export function IdeaCard({ idea, onClick, style }: { idea: Idea; onClick?: () => void; style?: CSSProperties }) {
  return (
    <Press onClick={onClick} label={idea.title} style={{ height: 76, display: 'flex', alignItems: 'center', padding: '0 12px 0 14px', borderRadius: 24, backgroundColor: C.surface, color: C.text, ...style }}>
      <span style={{ width: 18, textAlign: 'center', color: C.text3, ...TYPE['Display/2XS'] }}>{idea.rank}</span>
      <span style={{ position: 'relative', marginLeft: 8, width: 34, height: 60, borderRadius: 8, overflow: 'hidden', flexShrink: 0, backgroundColor: C.raised, backgroundImage: `url(${idea.thumb})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <span style={{ position: 'absolute', left: 3, bottom: 3 }}>
          <Icon name={idea.platform} size={12} />
        </span>
      </span>
      <span style={{ flex: 1, minWidth: 0, margin: '0 8px 0 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...TYPE['Title/XS'] }}>{idea.title}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 12, whiteSpace: 'nowrap', ...TYPE['Caption/S'] }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: C.lime }}>
            <Icon name="trend-up" size={11} />
            {idea.growth}
          </span>
          <span style={{ color: C.text2 }}>{idea.views}</span>
        </span>
      </span>
      <Icon name="chevron-right" size={20} color={C.text3} />
    </Press>
  )
}

/** A part of a thread that opens in place (grid rows 0fr → 1fr over 500 ms), pushing what is above it up. */
export function Expand({ open, children, style }: { open: boolean; children: ReactNode; style?: CSSProperties }) {
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
  return (
    <div style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0, transition: `grid-template-rows 500ms ${ease}, opacity 500ms ${ease}` }}>
      <div style={{ minHeight: 0, overflow: 'hidden', ...style }}>{children}</div>
    </div>
  )
}

/** The blinking lime typing caret. */
export function Caret({ height = 20 }: { height?: number }) {
  return <span aria-hidden="true" style={{ display: 'inline-block', width: 2, height, marginLeft: 1, verticalAlign: 'text-bottom', backgroundColor: C.lime, animation: 'rui-caret 1s steps(1) infinite' }} />
}

// ---------- effects ----------

const BEAMS = {
  /** Libraries.dev "colorful", as on the Hook block and the suggested hook (1.96 s a lap). */
  colorful: 'transparent 0deg, transparent 108deg, rgba(40, 140, 255, 0.3) 140deg, rgb(40, 140, 255) 168deg, rgb(100, 70, 255) 192deg, rgb(180, 40, 240) 214deg, #FFE6F2 236deg, rgb(255, 50, 100) 256deg, rgb(255, 120, 40) 282deg, rgba(50, 200, 80, 0.35) 314deg, transparent 342deg',
  /** Rostro AI's colours, as on the website's AI tile and the chat's cost card. */
  rostroAi: 'transparent 0deg, transparent 108deg, rgba(47, 91, 255, 0.25) 140deg, #2F5BFF 187deg, #6E7BFF 218deg, #DFE4FF 238deg, #A98CFF 258deg, #A98CFF 288deg, rgba(169, 140, 255, 0.3) 315deg, transparent 342deg',
}

/**
 * Border beam: a light that keeps travelling round the edge of its parent (a thin ring plus a
 * soft glow inside the edge, no blur). Put it last inside a `position: relative` parent with
 * rounded corners; it takes those corners. Fades with `active`.
 */
export function BorderBeam({ palette = 'colorful', duration, width = 1.5, active = true }: { palette?: keyof typeof BEAMS; duration?: number; width?: number; active?: boolean }) {
  const vars = { '--rui-stops': BEAMS[palette], '--rui-dur': `${duration ?? (palette === 'colorful' ? 1.96 : 4)}s`, '--rui-w': `${width}px` } as CSSProperties
  return (
    <span aria-hidden="true" style={{ ...abs, ...vars, overflow: 'hidden', opacity: active ? 1 : 0, transition: 'opacity 600ms ease' }}>
      <RuiStyles />
      <span className="rui-beam-glow" />
      <span className="rui-beam-ring" />
    </span>
  )
}

/** A Metal headline ("Saved to your photos"): chrome letters with the liquid slowly moving. */
export function MetalText({ children, v = 'Display/S', style }: { children: ReactNode; v?: TextVariant; style?: CSSProperties }) {
  return (
    <>
      <RuiStyles />
      <Txt v={v} className="rui-metal-text" style={style}>
        {children}
      </Txt>
    </>
  )
}

/** "Thinking" with light passing over it (1.6 s). */
export function ThinkingText({ children = 'Thinking', v = 'Body/L' }: { children?: ReactNode; v?: TextVariant }) {
  return (
    <>
      <RuiStyles />
      <Txt v={v} as="span" className="rui-thinking" style={{ display: 'inline-block' }}>
        {children}
      </Txt>
    </>
  )
}

const R_PATH =
  'M0 92.9V19.84H20.62V30.88C22.59 27.25 25.04 24.38 27.99 22.27C30.93 20.16 34.27 19.1 38 19.1H46.99V37.37H35.94C32.31 37.37 29.36 38.3 27.1 40.16C24.85 42.03 23.2 44.8 22.17 48.49C21.14 52.17 20.62 56.66 20.62 61.97V92.9H0Z'
const SPARKLE_PATH =
  'M79.99 24C82.98 42.35 93.65 53.01 111.99 56C93.65 58.99 82.98 69.65 79.99 88C77.01 69.65 66.34 58.99 47.99 56C66.34 53.01 77.01 42.35 79.99 24Z'
const TWINKLE_PATH = 'M101 26C101.65 32.35 101.65 32.35 108 33C101.65 33.65 101.65 33.65 101 40C100.35 33.65 100.35 33.65 94 33C100.35 32.35 100.35 32.35 101 26Z'

/**
 * Rostro AI's mark: the white "r" and the four-point sparkle. While `animating`, one 3.6 s
 * cycle: the sparkle breathes (1 → 1.06), twists 90° over 0.7 s with a little overshoot and a
 * white twinkle; its colours turn once every 6 s. Still in the header (30) and beside old replies.
 */
export function RostroAiMark({ size = 30, animating = true }: { size?: number; animating?: boolean }) {
  const id = useId()
  const reduce = useReducedMotion()
  const live = animating && !reduce
  const fill: CSSProperties = { transformBox: 'fill-box', transformOrigin: 'center' }
  return (
    <>
    <RuiStyles />
    <svg width={size} height={size} viewBox="0 0 112 112" fill="none" aria-hidden="true" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      <path d={R_PATH} fill="#FFFFFF" />
      <g style={{ ...fill, animation: live ? 'rui-breathe 3.6s ease-in-out infinite' : undefined }}>
        <g style={{ ...fill, animation: live ? 'rui-twist 3.6s linear infinite' : undefined }}>
          <path d={SPARKLE_PATH} fill={`url(#${id})`} />
        </g>
      </g>
      {live ? <path d={TWINKLE_PATH} fill="#FFFFFF" style={{ opacity: 0, animation: 'rui-twinkle 3.6s linear infinite' }} /> : null}
      <defs>
        <linearGradient id={id} x1="47.99" y1="56" x2="111.99" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4A7BFF" />
          <stop offset="0.5" stopColor="#8B7BFF" />
          <stop offset="0.85" stopColor="#D58BE8" />
          <stop offset="1" stopColor="#E6F2C8" />
          {live ? <animateTransform attributeName="gradientTransform" type="rotate" from="0 79.99 56" to="360 79.99 56" dur="6s" repeatCount="indefinite" /> : null}
        </linearGradient>
      </defs>
    </svg>
    </>
  )
}

const SWIRL = 'conic-gradient(from 90deg, #2F5BFF 0deg, #5B8CFF 93.6deg, #8B7BFF 165.6deg, #C28CF5 223.2deg, #EE8FD2 259.2deg, #9FD3FF 302.4deg, #DDF3B4 318.6deg, #8FC2FF 334.8deg, #2F5BFF 360deg)'
const RIM = 'radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px), #000 99%, transparent 100%)'

/**
 * The Rostro AI orb (Figma "Rostro AI orb (Voice ring)"): a glass sphere with Rostro AI's
 * colours swirling inside, a light top left and a rim ring. Idle turns once every 12 s and
 * breathes; thinking spins faster; listening and speaking swell with the voice.
 * `size` is the sphere; its halo reaches past it without taking room.
 */
export function RostroOrb({ size = 56, state = 'idle' }: { size?: number; state?: 'idle' | 'listening' | 'thinking' | 'speaking' }) {
  const voice = state === 'listening' || state === 'speaking'
  return (
    <span aria-hidden="true" style={{ position: 'relative', display: 'inline-block', width: size, height: size, flexShrink: 0 }}>
      <RuiStyles />
      <span style={{ position: 'absolute', inset: -size * 0.3, borderRadius: '50%', backgroundImage: `radial-gradient(closest-side, ${hexA('#5B8CFF', voice ? 0.6 : 0.4)} 55%, rgba(139, 123, 255, 0) 100%)`, animation: voice ? 'rui-voice 0.9s ease-in-out infinite alternate' : undefined }} />
      <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', backgroundColor: C.bg, animation: `rui-breathe ${voice ? 0.9 : 4}s ease-in-out infinite` }}>
        <span style={{ position: 'absolute', inset: '-12%', borderRadius: '50%', backgroundImage: SWIRL, filter: `blur(${Math.max(1, size * 0.07)}px)`, animation: `rui-spin ${state === 'thinking' ? 2.4 : 12}s linear infinite` }} />
        <span style={{ ...abs, backgroundImage: 'radial-gradient(closest-side, rgba(11, 11, 11, 0) 70%, rgba(11, 11, 11, 0.55) 100%)' }} />
        <span style={{ position: 'absolute', left: '12%', top: '6%', width: '62%', height: '50%', borderRadius: '50%', backgroundImage: 'radial-gradient(closest-side, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0))' }} />
        <span style={{ ...abs, boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.45), inset 0 -2px 6px rgba(10, 10, 26, 0.55)' }} />
      </span>
      <span style={{ position: 'absolute', inset: -1, borderRadius: '50%', backgroundImage: SWIRL, opacity: 0.7, WebkitMaskImage: RIM, maskImage: RIM, animation: `rui-spin ${state === 'thinking' ? 2.4 : 12}s linear infinite` }} />
    </span>
  )
}

/**
 * The thinking orb on Generating screens: a white dot sphere (thinking-orbs' look) whose
 * dots turn on a tilted axis while a bright meridian sweeps across, like its "searching"
 * state. Shown only while AI works. One still frame with Reduce Motion.
 */
export function ThinkingOrb({ size = 64 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const px = size * 3
    canvas.width = px
    canvas.height = px
    const n = size < 40 ? 48 : 110
    const golden = Math.PI * (3 - Math.sqrt(5))
    const dots = Array.from({ length: n }, (_, i) => {
      const y = 1 - (i / (n - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      return { x: Math.cos(golden * i) * r, y, z: Math.sin(golden * i) * r }
    })
    const R = px * 0.4
    const tilt = 0.42
    const draw = (t: number) => {
      const turn = t * 0.7
      const sweep = (t * 1.6) % (Math.PI * 2)
      ctx.clearRect(0, 0, px, px)
      const shown = dots.map((d) => {
        const x = d.x * Math.cos(turn) - d.z * Math.sin(turn)
        const z1 = d.x * Math.sin(turn) + d.z * Math.cos(turn)
        const y = d.y * Math.cos(tilt) - z1 * Math.sin(tilt)
        const z = d.y * Math.sin(tilt) + z1 * Math.cos(tilt)
        const lon = Math.atan2(d.z, d.x)
        const off = Math.abs(((lon - sweep + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
        return { x, y, depth: (z + 1) / 2, lit: Math.max(0, 1 - off / 0.45) }
      })
      shown.sort((a, b) => a.depth - b.depth)
      for (const d of shown) {
        ctx.globalAlpha = Math.min(1, 0.14 + 0.66 * d.depth + 0.5 * d.lit * d.depth)
        ctx.beginPath()
        ctx.arc(px / 2 + d.x * R, px / 2 + d.y * R, (px / 64) * (0.55 + 0.9 * d.depth + 0.6 * d.lit), 0, Math.PI * 2)
        ctx.fillStyle = '#FFFFFF'
        ctx.fill()
      }
    }
    if (reduce) {
      draw(0.6)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const loop = (now: number) => {
      draw((now - t0) / 1000)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [size, reduce])
  return <canvas ref={ref} aria-hidden="true" style={{ display: 'block', width: size, height: size, flexShrink: 0 }} />
}

// [colour, opacity, left, top, width, height]: the website's Figma voice glows on the canvas.
type Blob = readonly [string, number, number, number, number, number]
const GLOWS: Record<'greet' | 'live', readonly Blob[]> = {
  greet: [
    ['#2F5BFF', 0.35, -210, 504, 813, 600],
    ['#6E7BFF', 0.35, -240, 634, 480, 420],
    ['#A98CFF', 0.35, 160, 634, 480, 420],
  ],
  live: [
    ['#2F5BFF', 1, -210, 424, 813, 700],
    ['#6E7BFF', 0.9, -240, 554, 480, 420],
    ['#A98CFF', 0.7, 160, 554, 480, 420],
  ],
}

/**
 * Voice glow: Rostro AI's blue light rising from the bottom of the screen. `greet` is the calm
 * one under the greeting and chat; `live` is the bigger one while talking (it swells with
 * the voice when `speaking`); `working` breathes faintly (2.6 s) while AI writes.
 */
export function Glow({ kind = 'greet', speaking = false, visible = true }: { kind?: 'greet' | 'live' | 'working'; speaking?: boolean; visible?: boolean }) {
  const blobs = GLOWS[kind === 'live' ? 'live' : 'greet']
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', opacity: visible ? 1 : 0, transition: 'opacity 500ms ease' }}>
      <RuiStyles />
      <div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 100%', animation: speaking ? 'rui-voice 0.9s ease-in-out infinite alternate' : kind === 'working' ? 'rui-work 2.6s ease-in-out infinite alternate' : undefined, translate: kind === 'working' ? '0 60px' : undefined }}>
        {blobs.map(([color, a, left, top, width, height]) => (
          <div key={color} style={{ position: 'absolute', left, top, width, height, backgroundImage: `radial-gradient(closest-side, ${hexA(color, a)} 0%, ${hexA(color, a)} 55%, ${hexA(color, a * 0.85)} 66%, ${hexA(color, a * 0.5)} 78%, ${hexA(color, a * 0.15)} 90%, ${hexA(color, 0)} 100%)` }} />
        ))}
      </div>
    </div>
  )
}

// ---------- sample data (the products' own demo data) ----------

/** The app's and website's sample creator. */
export const SIA = {
  name: 'Sia',
  greeting: 'Hi, Sia',
  credits: 62,
  region: { code: 'US', name: 'the United States' },
} as const

/** Home's niche chips in order; Food is the one selected in the demos. The Region chip follows them. */
export const NICHES = ['All', 'Food', 'Travel'] as const

/** The line under "Trending food ideas". */
export const UPDATED = 'Updated today at 1:00 AM in the United States'

/** What things cost: a script is the only thing that spends credits besides a chat reply. */
export const COSTS = { script: 2, reply: 1 } as const

export type Idea = {
  rank: number
  title: string
  /** Lime growth line, e.g. "+180% this week". */
  growth: string
  views: string
  platform: PlatformName
  /** 108 × 192 photo for the 34 × 60 thumbnail. */
  thumb: string
  /** A larger 9:16 photo for Idea detail (360 × 640), where there is one. */
  media?: string
  channel?: string
}

/** The trending food ideas from the website's Rostro AI copy. */
export const IDEAS: readonly Idea[] = [
  { rank: 1, title: 'Rating every hot dog in the city', growth: '+180% this week', views: '1.2M views', platform: 'instagram', thumb: '/demos/rostro/idea-hotdog.webp' },
  { rank: 2, title: 'What a barista orders on their day off', growth: '+140% this week', views: '860K views', platform: 'tiktok', thumb: '/demos/rostro/idea-cafe.webp', media: '/demos/rostro/idea-cafe-large.webp', channel: '37× its channel size' },
  { rank: 3, title: 'One-pan breakfast in 10 minutes', growth: '+96% this week', views: '540K views', platform: 'shorts', thumb: '/demos/rostro/idea-breakfast.webp' },
]
