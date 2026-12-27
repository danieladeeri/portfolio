'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** A point on the screen canvas, in percent of its width and height. */
export type Point = { x: number; y: number }

export type DemoStep<S> = {
  /** What happens in this step, shown under the demo. */
  label: string
  /** The screen's state once the step has happened. */
  state: S
  /** Where the cursor goes before the step happens. Omit to leave it where it is; null hides it. */
  cursor?: Point | null
  /** Press at the cursor before the state changes. */
  click?: boolean
  /** Camera: how far to zoom in (1 = whole device) and the point to keep in view. */
  zoom?: { scale: number; at: Point }
  /**
   * Phone-width stages only: the point the follow camera keeps in view, when it
   * should differ from zoom.at (a phone shows under half of a wide screen).
   * Defaults to zoom.at, then the cursor. Desktop ignores it, and with it set the
   * phone keeps its normal scale instead of following the desktop push-in.
   */
  phone?: Point
  /** Show the click first, then push in: until the press, the camera stays wide (a phone follows the cursor). */
  zoomAfter?: boolean
  /** How long to stay on the step once it has happened, in ms. */
  hold?: number
}

export type DemoApi = {
  step: number
  playing: boolean
  /** Jump to a step (pauses the autoplay, so a visitor can drive the demo themselves). */
  go: (step: number) => void
}

type Frame = 'phone' | 'browser' | 'tablet' | 'none'

type Props<S> = {
  /** Accessible name for the demo. */
  title: string
  steps: DemoStep<S>[]
  frame: Frame
  /** Design size of the screen in px, e.g. 390×844 for a phone. */
  canvas: { w: number; h: number }
  /** Draws the screen for a state. */
  render: (state: S, api: DemoApi) => ReactNode
  /** Address shown in the browser frame. */
  url?: string
  /** Optional line under the step captions. */
  caption?: string | null
  /** Stage backdrop colour behind the device. */
  backdrop?: string
}

const STAGE_ASPECT = { phone: 16 / 11, browser: 16 / 10.4, tablet: 16 / 11, none: 16 / 9.4 } as const
const PHONE_ASPECT_MOBILE = 5 / 8
/** On a phone-width stage, wide screens are shown at least this big (design px → screen px), with the camera following the action. */
const FOLLOW_K = 0.62
const FOLLOW_MAX_ZOOM = 4.2
const FOLLOW_MAX_K = 0.8

/** Camera offset on one axis that keeps `focus` centred but never shows past the device's edges. */
const clampAxis = (view: number, s: number, focus: number, start: number, len: number) =>
  len * s <= view ? view / 2 - s * (start + len / 2) : Math.min(-s * start, Math.max(view - s * (start + len), view / 2 - s * focus))
const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })

/**
 * The stage every case-study demo runs on: a device frame with a real UI
 * inside, a cursor that moves to what's about to happen, presses it, and a
 * camera that zooms in on the detail that matters, step by step. It plays on
 * its own while on screen; a visitor can pause, replay, pick a step, or tap
 * the UI itself. With reduced motion it doesn't autoplay and moves instantly.
 */
/** Where the cursor was last placed by the steps up to `step` (null and undefined skipped). */
function lastCursor<S>(steps: DemoStep<S>[], step: number): Point | null {
  for (let i = step; i >= 0; i--) {
    const c = steps[i]?.cursor
    if (c) return c
  }
  return null
}

export function DemoStage<S>({ title, steps, frame, canvas, render, url, caption, backdrop }: Props<S>) {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [step, setStep] = useState(0)
  const [cursor, setCursor] = useState<Point | null>(steps[0]?.cursor ?? null)
  const [pressing, setPressing] = useState(false)
  const [camera, setCamera] = useState(steps[0]?.zoom ?? null)
  const [phoneAt, setPhoneAt] = useState(steps[0]?.phone ?? null)
  const [userPaused, setUserPaused] = useState(false)
  const [inView, setInView] = useState(false)
  const stepRef = useRef(0)
  stepRef.current = step

  // measure the stage
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // play only while on screen
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.45 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const playing = inView && !userPaused && !reduce

  // the script: for each step, move → (press) → change state → hold
  useEffect(() => {
    if (!playing) return
    const controller = new AbortController()
    const { signal } = controller
    const run = async () => {
      let i = stepRef.current
      try {
        // hold on the current step first, then carry on from the next one
        await sleep(steps[i]?.hold ?? 1600, signal)
        for (;;) {
          i = (i + 1) % steps.length
          const s = steps[i]
          if (i === 0) {
            // loop: settle back to the start, wide
            setCamera(null)
            await sleep(500, signal)
          }
          if (s.cursor !== undefined) setCursor(s.cursor)
          const aim = () => {
            if (s.zoom !== undefined || i === 0) setCamera(s.zoom ?? null)
            if (s.phone !== undefined || s.zoom !== undefined || i === 0) setPhoneAt(s.phone ?? null)
          }
          if (s.zoomAfter) {
            setCamera(null)
            setPhoneAt(null)
          } else aim()
          if (s.cursor) await sleep(700, signal)
          if (s.click) {
            setPressing(true)
            await sleep(170, signal)
            setPressing(false)
            if (s.zoomAfter) aim()
          }
          setStep(i)
          await sleep(s.hold ?? 1600, signal)
        }
      } catch {
        // paused or unmounted
      }
    }
    run()
    return () => controller.abort()
  }, [playing, steps])

  const go = useCallback(
    (i: number) => {
      const s = steps[i]
      if (!s) return
      setUserPaused(true)
      setStep(i)
      if (s.cursor !== undefined) setCursor(s.cursor)
      setCamera(s.zoom ?? null)
      setPhoneAt(s.phone ?? null)
    },
    [steps],
  )

  const replay = () => {
    setStep(0)
    setCursor(steps[0]?.cursor ?? null)
    setCamera(steps[0]?.zoom ?? null)
    setPhoneAt(steps[0]?.phone ?? null)
    setUserPaused(false)
  }

  // ---- geometry: where the screen sits on the stage, and the camera ----
  const narrow = size.w > 0 && size.w < 560
  // A wide screen squeezed onto a phone-width stage is too small to read, so the
  // stage gets taller and the camera stays in, following the action step by step.
  const follow = narrow && frame !== 'phone'
  const pad = frame === 'phone' ? (narrow ? 0.07 : 0.06) : frame === 'none' ? 0.03 : 0.05
  const bezel = frame === 'phone' ? 10 : frame === 'tablet' ? 14 : 0
  const urlBar = frame === 'browser' ? Math.max(26, Math.round(size.w * 0.032)) : 0
  // zoomed in, a bar drawn inside the device would come out huge and cropped, so on
  // follow stages it sits across the top of the stage at its real size instead
  const bar = follow ? 0 : urlBar
  const topBar = follow ? urlBar : 0
  const kWidth = size.w ? (size.w * (1 - pad * 2) - bezel * 2) / canvas.w : 0
  const minZoom = follow && kWidth ? Math.min(FOLLOW_MAX_ZOOM, Math.max(1, FOLLOW_K / kWidth)) : 1
  const followH = follow && kWidth ? minZoom * (canvas.h * kWidth + bezel * 2) * 1.02 + topBar : 0
  const availW = size.w * (1 - pad * 2) - bezel * 2
  const availH = size.h * (1 - pad * 2) - bezel * 2 - bar
  const k = size.w ? Math.min(availW / canvas.w, availH / canvas.h) : 0
  const screenW = canvas.w * k
  const screenH = canvas.h * k
  const deviceW = screenW + bezel * 2
  const deviceH = screenH + bezel * 2 + bar
  const deviceX = (size.w - deviceW) / 2
  const deviceY = topBar + (size.h - topBar - deviceH) / 2
  const screenX = deviceX + bezel
  const screenY = deviceY + bezel + bar

  let cam = { x: 0, y: 0, scale: 1 }
  if (follow && size.w) {
    // keep in on the step's phone point, else its zoom point, else the cursor (or where it last was)
    const focus = phoneAt ?? camera?.at ?? cursor ?? lastCursor(steps, step) ?? { x: 50, y: 40 }
    // a step that zooms in on desktop goes a little further in, but never past FOLLOW_MAX_K, so a card still fits
    const s = camera && !phoneAt ? Math.min(FOLLOW_MAX_ZOOM, FOLLOW_MAX_K / kWidth, Math.max(minZoom, minZoom * (1 + (camera.scale - 1) * 0.3))) : minZoom
    const px = screenX + (focus.x / 100) * screenW
    const py = screenY + (focus.y / 100) * screenH
    cam = { x: clampAxis(size.w, s, px, deviceX, deviceW), y: topBar + clampAxis(size.h - topBar, s, py, deviceY, deviceH), scale: s }
  } else if (camera && size.w) {
    const s = camera.scale
    const px = screenX + (camera.at.x / 100) * screenW
    const py = screenY + (camera.at.y / 100) * screenH
    const tx = Math.min(0, Math.max(size.w - s * size.w, size.w / 2 - s * px))
    const ty = Math.min(0, Math.max(size.h - s * size.h, size.h / 2 - s * py))
    cam = { x: tx, y: ty, scale: s }
  }

  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 70, damping: 18, mass: 1 }
  const cursorSpring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 120, damping: 20 }
  const aspect = frame === 'phone' && narrow ? PHONE_ASPECT_MOBILE : follow && followH ? size.w / followH : STAGE_ASPECT[frame]
  const current = steps[step]
  const api: DemoApi = { step, playing, go }

  return (
    <figure className="breakout demo" data-reveal="" aria-label={title}>
      <div
        ref={stageRef}
        className="demo-stage"
        style={{ aspectRatio: String(aspect), background: backdrop }}
        aria-hidden={false}
      >
        {topBar ? (
          <div className="demo-browser-bar" data-overlay="" style={{ height: topBar }}>
            <span className="demo-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {url ? <span className="demo-url">{url}</span> : null}
          </div>
        ) : null}
        {size.w ? (
          <motion.div
            className="demo-camera"
            initial={false}
            animate={cam}
            transition={spring}
            style={{ transformOrigin: '0 0' }}
          >
            <div
              className="demo-device"
              data-frame={frame}
              style={{ left: deviceX, top: deviceY, width: deviceW, height: deviceH, padding: bezel, paddingTop: bezel + bar }}
            >
              {frame === 'browser' ? (
                <div className="demo-browser-bar" style={{ height: bar }}>
                  <span className="demo-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  {url ? <span className="demo-url">{url}</span> : null}
                </div>
              ) : null}
              <div className="demo-screen" style={{ width: screenW, height: screenH }}>
                <div className="demo-canvas" style={{ width: canvas.w, height: canvas.h, transform: `scale(${k})` }}>
                  {current ? render(current.state, api) : null}
                  {cursor ? (
                    <motion.div
                      className="demo-cursor"
                      data-touch={frame === 'browser' || frame === 'none' ? undefined : ''}
                      initial={false}
                      animate={{ left: `${cursor.x}%`, top: `${cursor.y}%`, scale: pressing ? 0.82 : 1 }}
                      transition={cursorSpring}
                      aria-hidden="true"
                    >
                      {frame === 'browser' || frame === 'none' ? (
                        <svg width="22" height="22" viewBox="0 0 24 24">
                          <path
                            d="M5 3l14 8-6.2 1.6L10 19z"
                            fill="#fff"
                            stroke="#111"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <span className="demo-touch" />
                      )}
                      {pressing ? <span className="demo-ripple" /> : null}
                    </motion.div>
                  ) : null}
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </div>

      <figcaption className="demo-caption">
        <div className="demo-controls">
          <button
            type="button"
            className="demo-button"
            onClick={() => (playing ? setUserPaused(true) : step === steps.length - 1 ? replay() : setUserPaused(false))}
            aria-label={playing ? 'Pause demo' : 'Play demo'}
          >
            {playing ? (
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <rect x="2.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
                <rect x="8.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M4 2.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L4.9 1.7a.6.6 0 0 0-.9.5z" fill="currentColor" />
              </svg>
            )}
          </button>
          <ol className="demo-steps" aria-label={`${title} steps`}>
            {steps.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  className="demo-step"
                  data-active={i === step ? '' : undefined}
                  data-done={i < step ? '' : undefined}
                  onClick={() => go(i)}
                  aria-label={`Step ${i + 1}: ${s.label}`}
                  aria-current={i === step ? 'step' : undefined}
                />
              </li>
            ))}
          </ol>
          <button type="button" className="demo-button" onClick={replay} aria-label="Replay demo">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path
                d="M2.5 7a4.5 4.5 0 1 0 1.4-3.3M2.5 1.8v2.4h2.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <p className="demo-label t-16" aria-live="polite">
          <span className="text-muted">{String(step + 1).padStart(2, '0')}</span> {current?.label}
        </p>
        {caption ? <p className="t-13 mt-1 text-muted">{caption}</p> : null}
      </figcaption>
    </figure>
  )
}
