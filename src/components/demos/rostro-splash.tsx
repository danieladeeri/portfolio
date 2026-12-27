'use client'

import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useId, type CSSProperties } from 'react'

import { geistMono } from './fonts'
import { Button, C, Chip, CreditChip, Icon, IdeaCard, LinkBar, PageTitle, RostroScreen, StatusBar, TYPE, Txt, UPDATED, type Idea } from './rostro-ui'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'

/*
 * Rostro's splash and first welcome card, replayed in slow motion with a timeline
 * strip on top. Every number comes from the app's own motion.
 */

type State = {
  /** Where the clock starts and stops for this step, in ms since the splash began. */
  from: number
  to: number
  /** How many times slower than real time it plays. */
  slow: number
  /** The easing note is open. */
  curves?: boolean
  /** The Reduce Motion version: small logo and glow, no rows, then the finished card. */
  still?: boolean
}

// ---------- the splash ----------

const W = 390
const H = 844
const FADE_IN = 200
const GATHER_AT = 400
const GATHER_MS = 650
const SHRINK_AT = GATHER_AT + GATHER_MS
const SHRINK_MS = 500
const SPLASH_HOLD = SHRINK_AT + SHRINK_MS + 300
/** The splash's exit fade (motion.duration.standard). */
const FADE_OUT = 220
/** With Reduce Motion on, the small logo just shows for this long. */
const STILL_MS = 900

const ASPECT = 644 / 2524
const ROW_W = W - 16 * 2
const ROW_H = ROW_W * ASPECT
const ROW_STEP = ROW_H * 1.12
const ROW_COUNT = Math.ceil((H / 2 + ROW_H / 2) / ROW_STEP)
const END_W = Math.min(240, Math.max(150, W * 0.44))
const END_SCALE = END_W / ROW_W
const MID = { left: (W - ROW_W) / 2, top: (H - ROW_H) / 2 }
const ROW_DOTS = [C.violet, C.coral, C.sky, C.yellow]
const ROWS = Array.from({ length: ROW_COUNT * 2 + 1 }, (_, i) => i - ROW_COUNT)
  .filter((row) => row !== 0)
  .map((row) => ({ dy: row * ROW_STEP, dot: ROW_DOTS[((row % 4) + 4) % 4] }))

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x))
const easeOutQuint = (x: number) => 1 - (1 - x) ** 5
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3
const fadeIn = (ms: number) => clamp01(ms / FADE_IN)
/** How far the rows are from the middle: 1 at their places, 0 gathered. */
const rowReach = (ms: number) => 1 - easeOutExpo(clamp01((ms - GATHER_AT) / GATHER_MS))
/** Rows fade over the second half of the way in. */
const rowOpacity = (ms: number) => clamp01(2 * rowReach(ms))
const shrink = (ms: number) => easeOutQuint(clamp01((ms - SHRINK_AT) / SHRINK_MS))
const splashExit = (ms: number) => 1 - clamp01((ms - SPLASH_HOLD) / FADE_OUT)

/** The "live dot" logo: "rostr" in Host Grotesk ExtraBold outlines and a dot. */
const WORD =
  'M36 0V-496H176V-421Q196 -458 226.0 -479.5Q256 -501 294 -501H355V-377H280Q243 -377 220.0 -358.0Q197 -339 186.5 -301.5Q176 -264 176 -210V0Z M633 12Q558 12 497.5 -21.0Q437 -54 401.5 -113.0Q366 -172 366 -248Q366 -325 401.5 -383.5Q437 -442 498.0 -475.0Q559 -508 633 -508Q708 -508 768.5 -475.0Q829 -442 864.5 -383.5Q900 -325 900 -248Q900 -172 864.5 -113.0Q829 -54 768.5 -21.0Q708 12 633 12ZM633 -109Q667 -109 695.0 -124.5Q723 -140 739.5 -171.0Q756 -202 756 -248Q756 -294 739.0 -325.0Q722 -356 694.5 -371.5Q667 -387 634 -387Q600 -387 572.0 -371.5Q544 -356 527.0 -325.5Q510 -295 510 -248Q510 -202 526.5 -171.0Q543 -140 571.0 -124.5Q599 -109 633 -109Z M1133 12Q1033 12 969.0 -35.0Q905 -82 897 -158H1040Q1047 -129 1074.0 -111.5Q1101 -94 1138 -94Q1179 -94 1200.5 -108.5Q1222 -123 1222 -144Q1222 -161 1206.0 -171.5Q1190 -182 1151 -186Q1137 -188 1112.5 -192.0Q1088 -196 1073 -199Q1031 -207 996.5 -225.5Q962 -244 942.0 -274.5Q922 -305 922 -349Q922 -416 972.0 -462.0Q1022 -508 1119 -508Q1217 -508 1273.5 -465.0Q1330 -422 1337 -346H1202Q1199 -373 1175.0 -387.0Q1151 -401 1120 -401Q1082 -401 1063.0 -388.0Q1044 -375 1044 -356Q1044 -325 1106 -314Q1115 -313 1131.5 -310.5Q1148 -308 1165.5 -305.5Q1183 -303 1193 -301Q1223 -297 1251.5 -287.5Q1280 -278 1302.5 -262.0Q1325 -246 1338.0 -220.0Q1351 -194 1351 -156Q1351 -106 1326.0 -68.0Q1301 -30 1252.5 -9.0Q1204 12 1133 12Z M1591 0Q1539 0 1503.5 -12.0Q1468 -24 1450.0 -58.5Q1432 -93 1432 -158V-379H1347V-496H1432V-632H1572V-496H1694V-379H1572V-175Q1572 -152 1577.0 -140.0Q1582 -128 1595.5 -123.5Q1609 -119 1632 -119H1691V0Z M1733 0V-496H1873V-421Q1893 -458 1923.0 -479.5Q1953 -501 1991 -501H2052V-377H1977Q1940 -377 1917.0 -358.0Q1894 -339 1883.5 -301.5Q1873 -264 1873 -210V0Z'

function Logo({ dot = C.lime, word = 1 }: { dot?: string; word?: number }) {
  return (
    <svg width={ROW_W} height={ROW_H} viewBox="0 -632 2524 644" aria-hidden="true" style={{ display: 'block' }}>
      <path d={WORD} fill="#FFFFFF" fillOpacity={word} />
      <circle cx={2305.5} cy={-248} r={218.5} fill={dot} />
    </svg>
  )
}

const LIME = (a: number) => `rgba(220, 251, 110, ${a})`
/** A soft lime glow whose centre sits on the bottom edge, over the bottom 49% (Figma "Bottom glow"). */
const GLOW: CSSProperties = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  height: H * 0.49,
  background: `radial-gradient(75% 70% at 50% 100%, ${LIME(0.2)} 0%, ${LIME(0.08)} 35%, ${LIME(0.02)} 70%, ${LIME(0)} 100%)`,
}
const AT_MIDDLE: CSSProperties = { position: 'absolute', left: MID.left, top: MID.top }

function Row({ dy, dot, clock }: { dy: number; dot: string; clock: MotionValue<number> }) {
  const y = useTransform(clock, (ms) => dy * rowReach(ms))
  const opacity = useTransform(clock, rowOpacity)
  return (
    <motion.div style={{ ...AT_MIDDLE, y, opacity }}>
      <Logo dot={dot} word={0.35} />
    </motion.div>
  )
}

function Splash({ clock }: { clock: MotionValue<number> }) {
  const exit = useTransform(clock, splashExit)
  const content = useTransform(clock, fadeIn)
  const scale = useTransform(clock, (ms) => 1 + (END_SCALE - 1) * shrink(ms))
  return (
    <motion.div style={{ position: 'absolute', inset: 0, backgroundColor: C.bg, opacity: exit }}>
      <motion.div style={{ position: 'absolute', inset: 0, opacity: content }}>
        <div style={GLOW} />
        {ROWS.map((row) => (
          <Row key={row.dy} dy={row.dy} dot={row.dot} clock={clock} />
        ))}
        <motion.div style={{ ...AT_MIDDLE, scale }}>
          <Logo />
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

/** Reduce Motion: the small logo and glow for 0.9 s, then the first screen at once. */
function StillSplash({ clock }: { clock: MotionValue<number> }) {
  const opacity = useTransform(clock, (ms) => (ms < STILL_MS ? 1 : 0))
  return (
    <motion.div style={{ position: 'absolute', inset: 0, backgroundColor: C.bg, opacity }}>
      <div style={GLOW} />
      <div style={{ ...AT_MIDDLE, transform: `scale(${END_SCALE})` }}>
        <Logo />
      </div>
    </motion.div>
  )
}

// ---------- welcome card 1.1 ----------

/** The welcome screen opens under the splash once it has been up long enough. */
const CARD_AT = SPLASH_HOLD
const PHOTO_MS = 1200
const PHONE_AT = 500
const PHONE_MS = 600
const PART_AT = PHONE_AT + PHONE_MS
const PART_MS = 350
/** The whole entrance with one floating part (entranceMs(1)). */
const CARD_MS = Math.max(PHOTO_MS, PART_AT + PART_MS)
const END = CARD_AT + CARD_MS

// The band keeps Figma's 393 × 493 frame; on this phone it loses 4 pt off the top so the
// copy and buttons fit.
const FRAME = { w: 393, h: 493 }
const BAND_SCALE = W / FRAME.w
const BAND_H = Math.min(FRAME.h * BAND_SCALE, H - 34 - 325)
const BAND_TOP = BAND_H - FRAME.h * BAND_SCALE
const PHONE = { x: 76, y: 108, w: 243, h: 445, r: 30.8, inset: 6, screenR: 23.1 }
const SCREEN_W = PHONE.w - PHONE.inset * 2
/** Where the photo and phone are cut off: inside the band's solid ink (475 to 493), so no edge of theirs shows. */
const BAND_CUT = 484
const PART = { x: 79, y: 418.1, w: 235, h: 51.8, scale: 51.8 / 76 }
const INK = (a: number) => `rgba(11, 11, 11, ${a})`
const FADE_STOPS = [0, 0.2, 0.4, 0.6, 0.8, 1]
const BOTTOM_FADE = `linear-gradient(to bottom, ${FADE_STOPS.map((s) => `${INK(s * s * (3 - 2 * s))} ${s * 100}%`).join(', ')})`
const IMG = (name: string) => `/demos/rostro/${name}`

// cubic-bezier(0.22, 1, 0.36, 1), the phone's curve, solved for y at x.
const bezier = (u: number, p1: number, p2: number) => 3 * (1 - u) ** 2 * u * p1 + 3 * (1 - u) * u * u * p2 + u ** 3
function phoneEase(x: number) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let low = 0
  let high = 1
  let u = x
  for (let i = 0; i < 24; i += 1) {
    u = (low + high) / 2
    if (bezier(u, 0.22, 0.36) < x) low = u
    else high = u
  }
  return bezier(u, 1, 1)
}
const photoScale = (t: number) => 1.06 - 0.06 * easeOutCubic(clamp01(t / PHOTO_MS))
const phoneProgress = (t: number) => phoneEase(clamp01((t - PHONE_AT) / PHONE_MS))
const partProgress = (t: number) => easeOutCubic(clamp01((t - PART_AT) / PART_MS))

// Card 1.1's screen: Home with Sia's niches, a take to resume and three trending ideas.
const HOME_IDEAS: Idea[] = [
  { rank: 1, title: 'The 10-minute workout I do before work', growth: '+180% this week', views: '450K views', platform: 'tiktok', thumb: IMG('splash-idea-1.webp') },
  { rank: 2, title: '3 iPhone settings to turn off today', growth: '+240% this week', views: '1.2M views', platform: 'instagram', thumb: IMG('splash-idea-2.webp') },
  { rank: 3, title: '3 high-protein breakfasts under $5', growth: '+95% this week', views: '310K views', platform: 'shorts', thumb: IMG('splash-idea-3.webp') },
]
const ellipsis: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

function HomeDemo() {
  const at = (top: number): CSSProperties => ({ position: 'absolute', top, left: 16, right: 16 })
  return (
    <div style={{ position: 'relative', width: 393, height: 852, color: C.text }}>
      <StatusBar />
      <PageTitle title="Hi, Sia" accessory={<CreditChip credits={62} />} />
      <div style={{ ...at(138), display: 'flex', justifyContent: 'space-between' }}>
        <Txt v="Label" color={C.text2}>
          Your niches
        </Txt>
        <Txt v="Label" color={C.lime}>
          Edit
        </Txt>
      </div>
      <div style={{ ...at(164), display: 'flex', gap: 6 }}>
        {['All', 'Tech', 'Fitness', 'Food'].map((niche, i) => (
          <Chip key={niche} size="small" label={niche} selected={i === 0} />
        ))}
      </div>
      <div style={{ ...at(220), height: 88, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 24, backgroundColor: C.surface }}>
        <div style={{ width: 40, height: 64, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised, backgroundImage: `url(${IMG('splash-resume.webp')})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
          <Icon name="play" size={16} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Txt v="Caption" color={C.text2}>
            Continue recording
          </Txt>
          <Txt v="Body/M" style={ellipsis}>
            I paid for five AI note apps so you don&apos;t have to
          </Txt>
          <div style={{ display: 'flex', columnGap: 12 }}>
            {['Take 2', '0:48', '9:16'].map((m) => (
              <Txt key={m} v="Caption" color={C.text3}>
                {m}
              </Txt>
            ))}
          </div>
        </div>
        <div style={{ height: 40, padding: '0 14px', borderRadius: 999, display: 'flex', alignItems: 'center', backgroundColor: C.lime, color: C.onLime, ...TYPE.Label }}>Resume</div>
      </div>
      <div style={at(324)}>
        <LinkBar />
      </div>
      <div style={at(392)}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt v="Title/S">Trending ideas</Txt>
          <Txt v="Label" color={C.lime}>
            See all
          </Txt>
        </div>
        <Txt v="Caption" color={C.text3} style={ellipsis}>
          {UPDATED}
        </Txt>
      </div>
      <div style={{ ...at(448), display: 'flex', flexDirection: 'column', gap: 8 }}>
        {HOME_IDEAS.map((idea) => (
          <IdeaCard key={idea.rank} idea={idea} />
        ))}
      </div>
    </div>
  )
}

/** The see-through phone's rim: a 1.44 stroke from #3A3A3A to #0C0C0C. */
function PhoneEdge() {
  const id = `rim${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const e = 0.72
  return (
    <svg width={PHONE.w} height={PHONE.h} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A3A3A" />
          <stop offset="1" stopColor="#0C0C0C" />
        </linearGradient>
      </defs>
      <rect x={e} y={e} width={PHONE.w - e * 2} height={PHONE.h - e * 2} rx={PHONE.r - e} fill="none" stroke={`url(#${id})`} strokeWidth={1.44} />
    </svg>
  )
}

/** `t` is the time since the card opened; below 0 it isn't open yet (the splash covers the screen). */
function WelcomeCard({ t }: { t: MotionValue<number> }) {
  const visibility = useTransform(t, (v) => (v < 0 ? 'hidden' : 'visible'))
  const photo = useTransform(t, photoScale)
  const phone = useTransform(t, phoneProgress)
  const lift = useTransform(phone, (p) => 48 * (1 - p))
  // Figma's blur sizes are about twice the blur's spread, as in the app (sigma = blur / 2).
  const bodyBlur = useTransform(phone, (p) => `blur(${(3.15 * p).toFixed(2)}px)`)
  const screenBlur = useTransform(phone, (p) => `blur(${(9 * p).toFixed(2)}px)`)
  const part = useTransform(t, partProgress)
  const partScale = useTransform(part, (p) => 0.92 + 0.08 * p)
  const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h })
  const screenBox = box(PHONE.x + PHONE.inset, PHONE.y + PHONE.inset, SCREEN_W, PHONE.h - PHONE.inset)
  return (
    <motion.div style={{ position: 'absolute', inset: 0, backgroundColor: C.bg, visibility }}>
      <div style={{ position: 'absolute', top: 0, left: 0, width: W, height: BAND_H, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: BAND_TOP, width: FRAME.w, height: FRAME.h, transform: `scale(${BAND_SCALE})`, transformOrigin: '0 0' }}>
          <div style={{ ...box(0, 0, FRAME.w, BAND_CUT), overflow: 'hidden' }}>
            <motion.div style={{ ...box(0, 0, FRAME.w, FRAME.h), scale: photo, backgroundImage: `url(${IMG('splash-ideas-photo.webp')})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
          </div>
          <div style={{ ...box(0, 0, FRAME.w, 140), background: `linear-gradient(${INK(0.7)}, ${INK(0)})` }} />
          <div style={{ ...box(0, 0, FRAME.w, BAND_CUT), overflow: 'hidden' }}>
            <motion.div style={{ ...box(PHONE.x, PHONE.y, PHONE.w, PHONE.h), borderRadius: PHONE.r, y: lift, backdropFilter: bodyBlur, WebkitBackdropFilter: bodyBlur }} />
            <motion.div style={{ ...screenBox, borderRadius: PHONE.screenR, y: lift, backdropFilter: screenBlur, WebkitBackdropFilter: screenBlur }} />
            <motion.div style={{ ...box(PHONE.x, PHONE.y, PHONE.w, PHONE.h), borderRadius: PHONE.r, backgroundColor: INK(0.3), y: lift, opacity: phone }}>
              <PhoneEdge />
            </motion.div>
            <motion.div style={{ ...screenBox, overflow: 'hidden', borderRadius: `${PHONE.screenR}px ${PHONE.screenR}px 0 0`, y: lift, opacity: phone }}>
              <div style={{ transform: `scale(${SCREEN_W / 393})`, transformOrigin: '0 0' }}>
                <HomeDemo />
              </div>
            </motion.div>
          </div>
          <div style={{ ...box(0, 353, FRAME.w, 122), background: BOTTOM_FADE }} />
          {/* Solid from 475; it overlaps the fade and runs past the band's edge, so no seam shows. */}
          <div style={{ ...box(0, 474, FRAME.w, FRAME.h - 474 + 12), backgroundColor: C.bg }} />
          <motion.div style={{ ...box(PART.x, PART.y, PART.w, PART.h), display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: part, scale: partScale }}>
            <div style={{ width: 345, flexShrink: 0, transform: `scale(${PART.scale})` }}>
              <IdeaCard idea={HOME_IDEAS[1]} />
            </div>
          </motion.div>
        </div>
      </div>
      <div style={{ position: 'absolute', top: BAND_H + 29, left: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 6 }} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} style={{ width: i === 0 ? 24 : 8, height: 4, borderRadius: 999, backgroundColor: i === 0 ? C.violet : C.raised }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Txt v="Display/L">Never run out of ideas</Txt>
          <Txt v="Body/M" color={C.text2}>
            A trend in your niche, a post you love, a hook that works or your own topic, turned into a script.
          </Txt>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 24, right: 24, bottom: 34 + 12, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Button label="Next" />
        <Txt v="Label" color={C.text2} style={{ textAlign: 'center' }}>
          I already have an account
        </Txt>
      </div>
    </motion.div>
  )
}

// ---------- the timeline strip and the easing note (the demo's own overlay, not the app) ----------

const MONO = geistMono.style.fontFamily
/** Steps the strip's buttons open: the easing note, and the whole thing at real speed. */
const CURVES_STEP = 5
const REAL_STEP = 10
const HUD = { top: 46, left: 12, w: W - 24, h: 56, pad: 12, button: 28, speedW: 60, gap: 8 }
const EASE_BUTTON = { x: HUD.left + HUD.w - HUD.pad - HUD.button / 2, y: HUD.top + 8 + HUD.button / 2 }
const SPEED_BUTTON = { x: EASE_BUTTON.x - HUD.button / 2 - HUD.gap - HUD.speedW / 2, y: EASE_BUTTON.y }
const pct = (p: { x: number; y: number }): Point => ({ x: Math.round((p.x / W) * 1000) / 10, y: Math.round((p.y / H) * 1000) / 10 })

type Segment = { a: number; b: number; w: number; name: string }
const seg = (a: number, b: number, name: string, w = b - a): Segment => ({ a, b, w, name })
const SPLASH_PARTS = [seg(0, FADE_IN, 'Fade in'), seg(FADE_IN, GATHER_AT, 'Hold'), seg(GATHER_AT, SHRINK_AT, 'Gather · expo out'), seg(SHRINK_AT, SHRINK_AT + SHRINK_MS, 'Shrink · quint out'), seg(SHRINK_AT + SHRINK_MS, SPLASH_HOLD, 'Hold')]
const CARD_PARTS = [seg(CARD_AT, CARD_AT + PHONE_AT, 'Photo settles'), seg(CARD_AT + PHONE_AT, CARD_AT + PART_AT, 'Phone rises in'), seg(CARD_AT + PART_AT, END, 'Idea card pops in')]
const STILL_PARTS = [[seg(0, STILL_MS, 'Reduce Motion · no rows')], [seg(STILL_MS, STILL_MS, 'Finished card at once', CARD_MS)]]

function phaseName(ms: number, still?: boolean) {
  if (still) return ms < STILL_MS ? STILL_PARTS[0][0].name : STILL_PARTS[1][0].name
  if (ms < 1) return 'Launch screen'
  if (ms > SPLASH_HOLD && ms < CARD_AT + FADE_OUT) return 'Splash fades out'
  if (ms >= END) return 'Welcome card 1.1'
  return [...SPLASH_PARTS, ...CARD_PARTS].find((s) => ms <= s.b)?.name ?? ''
}

function Bar({ s, clock }: { s: Segment; clock: MotionValue<number> }) {
  const scaleX = useTransform(clock, (ms) => (s.b <= s.a ? (ms >= s.a ? 1 : 0) : clamp01((ms - s.a) / (s.b - s.a))))
  return (
    <div style={{ flex: s.w, height: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.16)' }}>
      <motion.div style={{ height: '100%', backgroundColor: C.lime, scaleX, originX: 0 }} />
    </div>
  )
}

function CurveIcon({ color }: { color: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 14C3.5 6 7 2.5 14 2" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="2" cy="14" r="1.6" fill={color} />
    </svg>
  )
}

const hudButton = (on: boolean, width: number): CSSProperties => ({
  appearance: 'none',
  border: 0,
  padding: 0,
  width,
  height: HUD.button,
  flexShrink: 0,
  borderRadius: 999,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  fontFamily: MONO,
  fontSize: 12,
  fontWeight: 600,
  backgroundColor: on ? C.lime : 'rgba(255, 255, 255, 0.1)',
  color: on ? C.onLime : C.text,
  transition: 'background-color 200ms ease-out, color 200ms ease-out',
})

function Hud({ state, clock, api }: { state: State; clock: MotionValue<number>; api: DemoApi }) {
  const name = useTransform(clock, (ms) => phaseName(ms, state.still))
  const time = useTransform(clock, (ms) => `${(Math.max(0, ms) / 1000).toFixed(2)} s`)
  const groups = state.still ? STILL_PARTS : [SPLASH_PARTS, CARD_PARTS]
  const real = state.slow === 1
  return (
    <div style={{ position: 'absolute', zIndex: 45, top: HUD.top, left: HUD.left, width: HUD.w, height: HUD.h, boxSizing: 'border-box', padding: `8px ${HUD.pad}px 0`, borderRadius: 16, backgroundColor: 'rgba(11, 11, 11, 0.66)', boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.09)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', fontFamily: MONO }}>
      <div style={{ height: HUD.button, display: 'flex', alignItems: 'center', gap: HUD.gap }}>
        <motion.span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: C.text, ...ellipsis }}>{name}</motion.span>
        <motion.span style={{ fontSize: 13, color: C.text2, fontVariantNumeric: 'tabular-nums' }}>{time}</motion.span>
        <button type="button" onClick={() => api.go(REAL_STEP)} aria-label="Play the splash at real speed" style={hudButton(real, HUD.speedW)}>
          {real ? '1×' : `${1 / state.slow}×`}
        </button>
        <button type="button" onClick={() => api.go(CURVES_STEP)} aria-label="Show the easing curves" style={hudButton(!!state.curves, HUD.button)}>
          <CurveIcon color={state.curves ? C.onLime : C.text} />
        </button>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 7 }}>
        {groups.map((group, g) => (
          <div key={g} style={{ flex: group.reduce((n, s) => n + s.w, 0), display: 'flex', gap: 2 }}>
            {group.map((s) => (
              <Bar key={`${s.a}-${s.name}`} s={s} clock={clock} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

const PLOT = { w: 150, h: 88, pad: 8 }

function Curve({ title, ease, ms, name }: { title: string; ease: (x: number) => number; ms: number; name: string }) {
  const reduce = useReducedMotion()
  const p = useMotionValue(reduce ? 1 : 0)
  useEffect(() => {
    if (reduce) {
      p.set(1)
      return
    }
    const run = ms * 3
    const total = run + 900
    const controls = animate(p, [0, 1, 1], { duration: total / 1000, times: [0, run / total, 1], ease: 'linear', repeat: Infinity, delay: 0.25 })
    return () => controls.stop()
  }, [p, ms, reduce])
  const iw = PLOT.w - PLOT.pad * 2
  const ih = PLOT.h - PLOT.pad * 2
  const X = (x: number) => PLOT.pad + x * iw
  const Y = (y: number) => PLOT.pad + (1 - y) * ih
  const d = Array.from({ length: 49 }, (_, i) => i / 48)
    .map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(ease(x)).toFixed(1)}`)
    .join(' ')
  const cx = useTransform(p, (v) => X(v))
  const cy = useTransform(p, (v) => Y(ease(v)))
  return (
    <div style={{ flex: 1, padding: '10px 10px 8px', borderRadius: 12, backgroundColor: 'rgba(255, 255, 255, 0.05)' }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{title}</div>
      <div style={{ fontSize: 11, color: C.text2, marginTop: 2 }}>
        {name} · {ms} ms
      </div>
      <svg width="100%" viewBox={`0 0 ${PLOT.w} ${PLOT.h}`} style={{ display: 'block', marginTop: 8 }} aria-hidden="true">
        <path d={`M${X(0)} ${Y(0)}H${X(1)} M${X(0)} ${Y(0)}V${Y(1)}`} stroke="rgba(255, 255, 255, 0.14)" strokeWidth="1" />
        <path d={`M${X(0)} ${Y(0)}L${X(1)} ${Y(1)}`} stroke="rgba(255, 255, 255, 0.28)" strokeWidth="1" strokeDasharray="3 3" />
        <path d={d} fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" />
        <motion.line x1={PLOT.pad} x2={cx} y1={cy} y2={cy} stroke={LIME(0.45)} strokeWidth="1" />
        <motion.circle cx={cx} cy={cy} r={4.5} fill={C.lime} />
      </svg>
    </div>
  )
}

function EasingNote() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: 'absolute', zIndex: 45, top: HUD.top + HUD.h + 6, left: HUD.left, width: HUD.w, boxSizing: 'border-box', padding: 10, borderRadius: 16, backgroundColor: 'rgba(11, 11, 11, 0.72)', boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.09)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', fontFamily: MONO, transformOrigin: '50% 0' }}
    >
      <div style={{ display: 'flex', gap: 8 }}>
        <Curve title="Rows gather" name="expo out" ms={GATHER_MS} ease={easeOutExpo} />
        <Curve title="Logo shrinks" name="quint out" ms={SHRINK_MS} ease={easeOutQuint} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '9px 2px 0', fontSize: 11, lineHeight: '15px', color: C.text2 }}>
        <svg width="16" height="2" aria-hidden="true">
          <path d="M0 1H16" stroke="rgba(255, 255, 255, 0.5)" strokeDasharray="3 3" />
        </svg>
        linear, for comparison
      </div>
      <div style={{ margin: '4px 2px 1px', fontSize: 11, lineHeight: '15px', color: C.text2 }}>Picked over: easy ease (gentle or strong), slow to fast, spring.</div>
    </motion.div>
  )
}

// ---------- the screen ----------

function Screen({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const clock = useMotionValue(state.to)
  const { from, to, slow } = state
  useEffect(() => {
    if (reduce || from === to) {
      clock.set(to)
      return
    }
    clock.set(from)
    const controls = animate(clock, to, { duration: ((to - from) * slow) / 1000, ease: 'linear' })
    return () => controls.stop()
  }, [clock, from, to, slow, reduce])
  const cardTime = useTransform(clock, (ms) => ms - CARD_AT)
  // Reduce Motion: the finished card, once the still splash has gone.
  const cardDone = useTransform(clock, (ms) => (ms < STILL_MS ? -1 : CARD_MS))
  return (
    <RostroScreen>
      <WelcomeCard key={state.still ? 'card-still' : 'card-live'} t={state.still ? cardDone : cardTime} />
      {state.still ? <StillSplash clock={clock} /> : <Splash clock={clock} />}
      <Hud key={state.still ? 'hud-still' : 'hud-live'} state={state} clock={clock} api={api} />
      <AnimatePresence>{state.curves ? <EasingNote key="note" /> : null}</AnimatePresence>
    </RostroScreen>
  )
}

// ---------- the script ----------

const WIDE = { scale: 1, at: { x: 50, y: 50 } }
const IDEA_AT = pct({ x: (PART.x + PART.w / 2) * BAND_SCALE, y: BAND_TOP + (PART.y + PART.h / 2) * BAND_SCALE })
const NOTE_AT = pct({ x: W / 2, y: HUD.top + 130 })

const STEPS: DemoStep<State>[] = [
  {
    label: "The app opens on the phone's plain black launch screen, so the hand-over to the splash can't be seen.",
    state: { from: 0, to: 0, slow: 4 },
    cursor: null,
    hold: 1600,
  },
  {
    label: '0–400 ms: rows of the logo and a soft lime glow fade in from black over 200 ms, then hold.',
    state: { from: 0, to: GATHER_AT, slow: 4 },
    hold: 2800,
  },
  {
    label: 'The middle row is the real logo; the copies show their letters at 35% and violet, coral, sky or yellow dots.',
    state: { from: GATHER_AT, to: GATHER_AT, slow: 5 },
    zoom: { scale: 2, at: { x: 50, y: 50 } },
    hold: 2900,
  },
  {
    label: '400–1050 ms: rows above move down and rows below move up, fast to slow, and fade over the second half.',
    state: { from: GATHER_AT, to: SHRINK_AT, slow: 5 },
    zoom: WIDE,
    hold: 4100,
  },
  {
    label: '1050–1550 ms: the one remaining logo shrinks to 44% of the screen width, again fast to slow.',
    state: { from: SHRINK_AT, to: SHRINK_AT + SHRINK_MS, slow: 5 },
    zoom: { scale: 1.6, at: { x: 50, y: 50 } },
    hold: 3300,
  },
  {
    label: 'Both moves run fast to slow, picked over a gentle or strong easy ease, slow to fast and a spring.',
    state: { from: SHRINK_AT + SHRINK_MS, to: SHRINK_AT + SHRINK_MS, slow: 5, curves: true },
    cursor: pct(EASE_BUTTON),
    click: true,
    zoom: { scale: 2, at: NOTE_AT },
    hold: 4600,
  },
  {
    label: '1550–1850 ms: a short hold, then the splash fades away over the first screen, already open underneath.',
    state: { from: SHRINK_AT + SHRINK_MS, to: CARD_AT + FADE_OUT, slow: 4 },
    cursor: null,
    zoom: WIDE,
    hold: 2900,
  },
  {
    label: 'Welcome card 1.1 opens on the photo alone, which settles from 106% to 100% over 1.2 s.',
    state: { from: CARD_AT + FADE_OUT, to: CARD_AT + PHONE_AT, slow: 4 },
    hold: 2100,
  },
  {
    label: 'At 0.5 s the see-through phone rises 48 pt and fades in, its frosted blur growing as it lands.',
    state: { from: CARD_AT + PHONE_AT, to: CARD_AT + PART_AT, slow: 4 },
    hold: 3300,
  },
  {
    label: 'Once the phone lands, the second trending idea pops out of it, growing from 92% to 100% in 0.35 s.',
    state: { from: CARD_AT + PART_AT, to: END, slow: 5 },
    zoom: { scale: 1.9, at: IDEA_AT },
    hold: 3000,
  },
  {
    label: "At real speed the splash takes 1.85 s, and the card's entrance another 1.45 s.",
    state: { from: 0, to: END, slow: 1 },
    cursor: pct(SPEED_BUTTON),
    click: true,
    zoom: WIDE,
    hold: 4500,
  },
  {
    label: 'With Reduce Motion on, the splash is the small logo and glow for 0.9 s, then the finished card at once.',
    state: { from: 0, to: STILL_MS + 500, slow: 2, still: true },
    cursor: null,
    hold: 3400,
  },
]

export default function RostroSplashDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro: the splash, where rows of the live-dot logo gather into one"
      frame="phone"
      canvas={{ w: W, h: H }}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
