'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState, type CSSProperties, type ReactNode } from 'react'

import {
  BorderBeam,
  Button,
  C,
  Chip,
  CreditChip,
  EASE_OUT,
  Glow,
  Header,
  Icon,
  IconButton,
  IdeaCard,
  IDEAS,
  LinkBar,
  NICHES,
  PageTitle,
  RegionChip,
  RostroOrb,
  RostroScreen,
  SIA,
  TabBar,
  ThinkingOrb,
  Txt,
  TYPE,
  UPDATED,
  COSTS,
  useReveal,
  type IconName,
} from './rostro-ui'
import { DemoStage, type DemoApi, type DemoStep } from './stage'

/*
 * Rostro: from a trending idea to a timed script. Home, idea detail, script setup,
 * generating, the script editor, then back to the idea, where the balance has dropped
 * by the script's 2 credits. Layout, copy and sizes follow the app.
 */

type ScreenName = 'home' | 'detail' | 'setup' | 'generating' | 'editor'
type State = {
  screen: ScreenName
  /** How far the screen's content is scrolled, in canvas px. */
  scroll?: number
  /** Script setup's length, in seconds. */
  length?: 30 | 60
  /** The balance the screen shows. */
  credits?: number
}

const W = 390
const IDEA = IDEAS[1]
const START = SIA.credits
const AFTER = SIA.credits - COSTS.script

/** Notes in the shape the daily enrichment writes them: 1–2 plain sentences, and one spoken line under 15 words. */
const WHY =
  "People love seeing what the experts pick for themselves. A barista’s own order feels like insider knowledge, so viewers save it and tag the friend they get coffee with."
const SUGGESTED_HOOK = 'I asked my baristas what they order on their day off.'

/** A 60 s Casual script in the shape generate-script returns (hook, why it works, four timed body parts). */
const SCRIPT = {
  title: IDEA.title,
  hook: 'I asked my baristas what they order on their day off. Nobody said latte.',
  why: 'It opens on something regulars already wonder about, and the twist makes them stay for the answers.',
  segments: [
    {
      time: '0:03–0:17',
      cue: 'Close-up of the machine as you pull a shot',
      line: 'First up, Maya, six years on bar. Her order is a plain double espresso, no sugar. She says once you’ve made two hundred lattes in a morning, milk is the last thing you want.',
    },
    {
      time: '0:17–0:31',
      cue: 'Jo behind the counter, holding a cortado',
      line: 'Jo goes for a cortado. Half espresso, half warm milk, small enough to finish while it’s hot. Her rule is simple: if it takes longer than five minutes to drink, it’s dessert, not coffee.',
    },
    {
      time: '0:31–0:45',
      cue: 'Slow pour-over, steam in the window light',
      line: 'Sam surprised me. On his day off he skips espresso and makes a pour-over at home. He says it’s the only coffee nobody is waiting on, so he can taste it.',
    },
    {
      time: '0:45–1:00',
      cue: 'Back to you at the bar, sliding a cup to camera',
      line: 'So next time you’re in, try ordering like a barista. Keep it small, drink it while it’s hot, and ask what we’re brewing that day. You might never go back to the big cup.',
    },
  ],
}

/** Words as the app counts them: word-like segments, or spaces where there is no segmenter. */
function countWords(text: string): number {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    let n = 0
    for (const part of new Intl.Segmenter('en', { granularity: 'word' }).segment(text)) if (part.isWordLike) n += 1
    return n
  }
  return text.split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length
}
const WORDS = countWords([SCRIPT.hook, ...SCRIPT.segments.map((s) => s.line)].join('\n\n'))

/** Script setup's length presets and the words each one asks for (150 a minute). */
export const LENGTHS = [15, 30, 60, 90, 180, 300, 600] as const
export const lengthLabel = (s: number) => (s <= 90 ? `${s} s` : `${s / 60} min`)
export const wordsFor = (s: number) => Math.round((s * 150) / 60)
export const TONES = ['Casual', 'Educational', 'Funny', 'Bold'] as const
const STEPS = ['Reading the trend', 'Writing the hook', 'Building the body', 'Adding the caption and hashtags'] as const
/** The demo ticks the steps faster than the app's 2.5 s, so the loop keeps moving. */
const STEP_MS = 800

// ---------- small pieces ----------

export const row: CSSProperties = { display: 'flex', alignItems: 'center' }

function Divider() {
  return <div style={{ height: 1, backgroundColor: C.border }} />
}

/** Figma "Hook bank card" on Home: 72 tall, an accent-soft circle with the lime hook. */
export function HookBankCard({ onClick }: { onClick?: () => void }) {
  return (
    <div data-target="hook-bank" onClick={onClick} style={{ cursor: onClick ? 'pointer' : undefined, ...row, gap: 12, padding: 14, borderRadius: 24, backgroundColor: C.surface }}>
      <div style={{ width: 44, height: 44, borderRadius: 999, backgroundColor: C.limeSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.lime }}>
        <Icon name="hook" />
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Txt v="Title/XS">Start with a hook</Txt>
        <Txt v="Caption" color={C.text2}>
          65 proven openings to start from
        </Txt>
      </div>
      <Icon name="chevron-right" size={20} color={C.text3} />
    </div>
  )
}

/** Rostro AI on Home: "Ask Rostro AI" beside the 56 orb, with its thin light edge. */
export function AskRostroAi() {
  const edge = {
    '--rui-stops': '#5B8CFF 0deg, #8B7BFF 108deg, #0B0B0B 198deg, #C28CF5 288deg, #9FD3FF 340deg, #5B8CFF 360deg',
    '--rui-dur': '6s',
    '--rui-w': '2px',
  } as CSSProperties
  return (
    <div style={{ position: 'absolute', right: 24, bottom: 86 + 16, height: 56, ...row, gap: 12, zIndex: 5 }}>
      <div style={{ position: 'relative', height: 40, padding: '0 16px', borderRadius: 999, backgroundColor: C.raised, display: 'flex', alignItems: 'center', boxShadow: '0 0 16px rgba(91, 140, 255, 0.22)' }}>
        <span aria-hidden="true" className="rui-beam-ring" style={{ ...edge, inset: -2, borderRadius: 999 }} />
        <Txt v="Label/S" as="span">
          Ask Rostro AI
        </Txt>
      </div>
      <RostroOrb size={56} />
    </div>
  )
}

/** One of Script setup's stacked dark panels: a chevron and label, actions on the right, content below. */
export function Panel({ label, trailing, actions, accessory, children }: { label: string; trailing?: ReactNode; actions?: ReactNode; accessory?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 24, backgroundColor: C.surface }}>
      <div style={{ ...row, gap: 16, height: 16 }}>
        <div style={{ ...row, flex: 1, justifyContent: 'space-between', gap: 12 }}>
          <div style={{ ...row, gap: 6 }}>
            <Icon name="chevron-down" size={16} />
            <Txt v="Label" as="span">
              {label}
            </Txt>
          </div>
          {trailing}
        </div>
        {actions}
        {accessory}
      </div>
      {children}
    </div>
  )
}

/** The 9:16 thumbnail with the app's logo in its corner. */
function Thumb({ w = 34, h = 60 }: { w?: number; h?: number }) {
  return (
    <span style={{ position: 'relative', width: w, height: h, borderRadius: 8, overflow: 'hidden', flexShrink: 0, backgroundColor: C.raised, backgroundImage: `url(${IDEA.thumb})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <span style={{ position: 'absolute', left: 3, bottom: 3 }}>
        <Icon name={IDEA.platform} size={12} />
      </span>
    </span>
  )
}

/** The pinned area at a screen's foot: a solid ground, 20 above the button. */
export function Pinned({ children, top = 20 }: { children: ReactNode; top?: number }) {
  return <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 4, display: 'flex', flexDirection: 'column', gap: 8, padding: `${top}px 16px ${8 + 34}px`, backgroundColor: C.bg }}>{children}</div>
}

/** Scrolling content, moved like a flick of the finger. */
function Scroll({ by = 0, top = 0, children }: { by?: number; top?: number; children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <motion.div initial={false} animate={{ y: -by }} transition={reduce ? { duration: 0 } : { duration: 0.75, ease: EASE_OUT }}>
        {children}
      </motion.div>
    </div>
  )
}

// ---------- screens ----------

function Home({ credits, api }: { credits: number; api: DemoApi }) {
  return (
    <>
      <PageTitle title={SIA.greeting} accessory={<CreditChip credits={credits} />} />
      <div style={{ position: 'absolute', top: 114, left: 0, right: 0, padding: '24px 16px 0', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ ...row, justifyContent: 'space-between' }}>
            <Txt v="Label" color={C.text2}>
              Your niches
            </Txt>
            <Txt v="Label" color={C.lime}>
              Edit
            </Txt>
          </div>
          <div style={{ ...row, gap: 6 }}>
            {NICHES.map((n) => (
              <Chip key={n} size="small" label={n} selected={n === 'Food'} />
            ))}
            <RegionChip code="US" />
          </div>
        </div>
        <LinkBar />
        <HookBankCard />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div style={{ ...row, justifyContent: 'space-between' }}>
              <Txt v="Title/S">Trending food ideas</Txt>
              <Txt v="Label" color={C.lime}>
                See all
              </Txt>
            </div>
            <Txt v="Caption" color={C.text3}>
              {UPDATED}
            </Txt>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {IDEAS.map((idea) => (
              <div key={idea.rank} data-target={`idea-${idea.rank}`}>
                <IdeaCard idea={idea} onClick={idea.rank === IDEA.rank ? () => api.go(1) : undefined} style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <AskRostroAi />
      <TabBar active="home" />
    </>
  )
}

function Detail({ scroll, credits, api }: { scroll: number; credits: number; api: DemoApi }) {
  return (
    <>
      <Scroll by={scroll}>
        <div style={{ position: 'relative', height: 270, backgroundColor: C.raised, backgroundImage: `url(${IDEA.media})`, backgroundSize: 'cover', backgroundPosition: 'center 40%' }}>
          <IconButton icon="arrow-left" size={20} fill={40} tone="overlay" label="Back" onClick={() => api.go(0)} style={{ position: 'absolute', top: 58, left: 16 }} />
          <div style={{ position: 'absolute', left: 16, bottom: 16 }}>
            <Icon name={IDEA.platform} size={22} />
          </div>
          <div style={{ position: 'absolute', right: 16, bottom: 16, width: 48, height: 48, borderRadius: 999, backgroundColor: C.text, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play" size={20} color={C.onLime} />
          </div>
        </div>
        <div style={{ padding: '20px 24px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div data-target="stats" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ ...row, gap: 12 }}>
              {['Food', 'TikTok', 'United States'].map((t) => (
                <Txt key={t} v="Label/S" color={C.lime}>
                  {t}
                </Txt>
              ))}
            </div>
            <Txt v="Display/S">{IDEA.title}</Txt>
            <div style={{ ...row, gap: 14 }}>
              <div style={{ ...row, gap: 5 }}>
                <Icon name="play" size={14} />
                <Txt v="Caption/S">{IDEA.views}</Txt>
              </div>
              <Txt v="Caption/S" color={C.text2}>
                {IDEA.channel}
              </Txt>
            </div>
          </div>
          <Divider />
          <div>
            <Txt v="Title/S">Why it’s trending</Txt>
            <Txt v="Body/M" style={{ marginTop: 4 }}>
              {WHY}
            </Txt>
            <Txt v="Caption/S" color={C.text3} style={{ marginTop: 12 }}>
              Updated today at 1:00 AM
            </Txt>
          </div>
          <Divider />
          <div>
            <Txt v="Title/S">Suggested hook</Txt>
            <div data-target="hook-card" style={{ position: 'relative', marginTop: 4, padding: '12px 16px', borderRadius: 24, backgroundColor: C.surface }}>
              <Txt v="Body/M">{`“${SUGGESTED_HOOK}”`}</Txt>
              <BorderBeam />
            </div>
          </div>
        </div>
      </Scroll>
      <Pinned>
        <div data-target="write">
          <Button label="Write script from this" subLabel={`${COSTS.script} credits`} onClick={() => api.go(4)} />
        </div>
        <Txt v="Caption/S" color={C.text3} style={{ textAlign: 'center' }}>
          <span data-target="balance">You have {credits} credits</span>
        </Txt>
      </Pinned>
    </>
  )
}

function Setup({ length, credits, api }: { length: 30 | 60; credits: number; api: DemoApi }) {
  return (
    <>
      <Header title="New script" left="back" onLeft={() => api.go(3)} />
      <div style={{ position: 'absolute', top: 106, left: 0, right: 0, padding: '8px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Panel
          label="Based on"
          actions={
            <>
              <Txt v="Label" color={C.lime} as="span">
                Change
              </Txt>
              <Txt v="Label" color={C.text2} as="span">
                Remove
              </Txt>
            </>
          }
        >
          <div style={{ display: 'flex', gap: 12, padding: 8, borderRadius: 16, backgroundColor: C.raised }}>
            <Thumb />
            <div style={{ flex: 1, minWidth: 0, paddingTop: 2 }}>
              <Txt v="Caption/XS" color={C.text3}>
                Trending idea
              </Txt>
              <Txt v="Title/XS" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {IDEA.title}
              </Txt>
              <div style={{ ...row, gap: 12, marginTop: 6 }}>
                <div style={{ ...row, gap: 4, color: C.lime }}>
                  <Icon name="trend-up" size={11} />
                  <Txt v="Caption/S" as="span">
                    {IDEA.growth}
                  </Txt>
                </div>
                <Txt v="Caption/S" color={C.text2} as="span">
                  {IDEA.views}
                </Txt>
              </div>
            </div>
          </div>
        </Panel>
        <Panel label="Topic" accessory={<IconButton icon="mic" size={20} fill={44} style={{ margin: '-14px 0' }} />}>
          <Txt v="Body/L">{IDEA.title}</Txt>
          <Txt v="Caption/S" color={C.text2}>
            Your angle on this idea. Edit it to make it yours.
          </Txt>
        </Panel>
        <div data-target="length">
          <Panel
            label="Length"
            trailing={
              <Txt v="Caption/S" color={C.text3} as="span">
                About {wordsFor(length)} words
              </Txt>
            }
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {LENGTHS.map((s) => (
                <span key={s} data-target={`len-${s}`}>
                  <Chip size="medium" label={lengthLabel(s)} selected={s === length} onClick={s === 30 ? () => api.go(5) : s === 60 ? () => api.go(6) : undefined} />
                </span>
              ))}
              <Chip size="medium" label="Custom" />
            </div>
          </Panel>
        </div>
        <Panel label="Tone">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {TONES.map((t) => (
              <Chip key={t} size="small" label={t} selected={t === 'Casual'} />
            ))}
          </div>
        </Panel>
        <div style={{ height: 52, ...row, gap: 6, padding: '0 16px', borderRadius: 999, backgroundColor: C.surface }}>
          <Icon name="chevron-right" size={16} />
          <Txt v="Label" style={{ flex: 1 }}>
            More options
          </Txt>
          <Txt v="Caption/S" color={C.text2}>
            English, no call to action
          </Txt>
        </div>
      </div>
      <Pinned>
        <div data-target="generate">
          <Button label="Generate script" variant="lime" subLabel={`${COSTS.script} credits`} subIcon="sparkle" onClick={() => api.go(7)} />
        </div>
        <Txt v="Caption/S" color={C.text3} style={{ textAlign: 'center' }}>
          You have {credits} credits
        </Txt>
      </Pinned>
    </>
  )
}

function Radio({ state }: { state: 'done' | 'current' | 'next' }) {
  const fill = state === 'done' ? C.lime : state === 'current' ? C.limeSoft : C.border
  const dot = state === 'done' ? C.onLime : state === 'current' ? C.lime : null
  return (
    <span style={{ width: 22, height: 22, borderRadius: 999, flexShrink: 0, backgroundColor: fill, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color 200ms ease-out' }}>
      {dot ? <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: dot }} /> : null}
    </span>
  )
}

/** Generating (SA04): the orb, the title, the steps ticking off, the note and Cancel, over the working glow. */
function Generating({ api }: { api: DemoApi }) {
  const current = useReveal(STEPS.length - 1, STEP_MS * (STEPS.length - 1), { delay: STEP_MS, key: 'generating' })
  return (
    <>
      <Glow kind="working" />
      <div style={{ position: 'absolute', top: 54 + 146, left: 24, right: 24 }}>
        <ThinkingOrb size={64} />
        <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Txt v="Display/L">Writing your script</Txt>
          <Txt v="Body/S" color={C.text2}>
            {IDEA.title}
          </Txt>
        </div>
        <div data-target="steps" style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {STEPS.map((label, i) => {
            const state = i < current ? 'done' : i === current ? 'current' : 'next'
            return (
              <div key={label} style={{ ...row, gap: 12 }}>
                <Radio state={state} />
                <Txt v="Body/M" color={state === 'done' ? C.text2 : state === 'current' ? C.text : C.text3} style={{ transition: 'color 200ms ease-out' }}>
                  {label}
                </Txt>
              </div>
            )
          })}
        </div>
        <Txt v="Caption" color={C.text3} style={{ marginTop: 34 }}>
          About 10 seconds. If it fails, you won’t be charged.
        </Txt>
      </div>
      <button type="button" onClick={() => api.go(6)} style={{ position: 'absolute', bottom: 34 + 16, left: '50%', translate: '-50% 0', minHeight: 44, minWidth: 44, padding: '0 8px', border: 0, background: 'none', cursor: 'pointer', ...row, justifyContent: 'center' }}>
        <Txt v="Label" color={C.text2} as="span">
          Cancel
        </Txt>
      </button>
    </>
  )
}

function Note({ icon, color, children }: { icon: IconName; color: string; children: ReactNode }) {
  return (
    <div style={{ ...row, gap: 6, color }}>
      <Icon name={icon} size={14} />
      <Txt v="Caption/S" style={{ flex: 1 }}>
        {children}
      </Txt>
    </div>
  )
}

function BlockHeader({ label, timing, accent }: { label: string; timing: string; accent?: boolean }) {
  return (
    <div style={{ ...row, justifyContent: 'space-between' }}>
      <Txt v="Label" color={accent ? C.lime : C.text}>
        {label}
      </Txt>
      <Txt v="Caption/S" color={C.text3}>
        {timing}
      </Txt>
    </div>
  )
}

const block: CSSProperties = { position: 'relative', display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 16px 16px', borderRadius: 24, backgroundColor: C.surface }

/** The script editor for an AI script (SA05). */
function Editor({ scroll, api }: { scroll: number; api: DemoApi }) {
  const tags = ['60 s', `${WORDS} words`, 'Casual', 'English']
  return (
    <>
      <Header title="Script" left="back" onLeft={() => api.go(11)} right={<IconButton icon="flag" label="Report this script" style={{ marginRight: -10 }} />} />
      <Scroll by={scroll} top={106}>
        <div style={{ padding: '8px 16px 140px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ padding: '0 8px', display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 8 }}>
            <Txt v="Display/XS">{SCRIPT.title}</Txt>
            <div data-target="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {tags.map((t) => (
                <span key={t} style={{ padding: '4px 8px', borderRadius: 999, backgroundColor: C.raised, ...TYPE['Caption/S'], color: C.text2 }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div data-target="hook-block" style={block}>
            <BlockHeader label="Hook" timing="0:00–0:03" accent />
            <Txt v="Body/L">{SCRIPT.hook}</Txt>
            <Note icon="sparkle" color={C.text2}>
              {SCRIPT.why}
            </Note>
            <BorderBeam />
          </div>
          <div style={block}>
            <BlockHeader label="Body" timing="0:03–1:00" />
            {SCRIPT.segments.map((s) => (
              <div key={s.time} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Txt v="Caption/S" color={C.text3}>
                  {s.time}
                </Txt>
                <Txt v="Body/L">{s.line}</Txt>
                <Note icon="camera" color={C.text3}>
                  {s.cue}
                </Note>
              </div>
            ))}
          </div>
        </div>
      </Scroll>
      <Pinned top={16}>
        <div style={{ ...row, gap: 8 }}>
          <Button label="Regenerate" variant="raised" subLabel={`${COSTS.script} credits`} subIcon="sparkle" />
          <Button label="Continue to teleprompter" variant="lime" style={{ flex: 1, minWidth: 0 }} />
        </div>
      </Pinned>
    </>
  )
}

// ---------- navigation ----------

/** Where each screen sits in the stack: a deeper one pushes in from the right, a shallower one is revealed as the top one leaves. */
const DEPTH: Record<ScreenName, number> = { home: 0, detail: 1, setup: 2, generating: 2, editor: 3 }
const PARALLAX = -W * 0.3
export const layer = {
  initial: (d: number) => (d > 0 ? { x: W, opacity: 1, zIndex: 2 } : d < 0 ? { x: PARALLAX, opacity: 0.55, zIndex: 1 } : { x: 0, opacity: 0, zIndex: 2 }),
  shown: (d: number) => ({ x: 0, opacity: 1, zIndex: d < 0 ? 1 : 2 }),
  exit: (d: number) => (d > 0 ? { x: PARALLAX, opacity: 0.55, zIndex: 1 } : d < 0 ? { x: W, opacity: 1, zIndex: 2 } : { x: 0, opacity: 0, zIndex: 1 }),
}

function Phone({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  // The direction of the last move, kept with the screen it led to.
  const [nav, setNav] = useState({ screen: state.screen, dir: 0 })
  if (nav.screen !== state.screen) setNav({ screen: state.screen, dir: Math.sign(DEPTH[state.screen] - DEPTH[nav.screen]) })
  const dir = nav.screen === state.screen ? nav.dir : Math.sign(DEPTH[state.screen] - DEPTH[nav.screen])
  const t = reduce ? { duration: 0 } : dir === 0 ? { duration: 0.15, ease: 'easeOut' as const } : { duration: 0.42, ease: [0.32, 0.72, 0, 1] as const }
  const credits = state.credits ?? START

  let screen: ReactNode
  if (state.screen === 'home') screen = <Home credits={credits} api={api} />
  else if (state.screen === 'detail') screen = <Detail scroll={state.scroll ?? 0} credits={credits} api={api} />
  else if (state.screen === 'setup') screen = <Setup length={state.length ?? 60} credits={credits} api={api} />
  else if (state.screen === 'generating') screen = <Generating api={api} />
  else screen = <Editor scroll={state.scroll ?? 0} api={api} />

  return (
    <RostroScreen>
      <AnimatePresence initial={false} custom={dir}>
        <motion.div key={state.screen} custom={dir} variants={layer} initial="initial" animate="shown" exit="exit" transition={t} style={{ position: 'absolute', inset: 0, overflow: 'hidden', backgroundColor: C.bg }}>
          {screen}
        </motion.div>
      </AnimatePresence>
    </RostroScreen>
  )
}

// ---------- the script ----------

const STEPS_LIST: DemoStep<State>[] = [
  {
    label: 'Trending ideas are one way in: Home lists today’s for each niche the creator picked.',
    state: { screen: 'home' },
    cursor: { x: 62, y: 44 },
    hold: 2600,
  },
  {
    label: 'Tapping the second idea opens its detail: the post, where it trends and how far it travelled.',
    state: { screen: 'detail' },
    cursor: { x: 50, y: 68 },
    click: true,
    hold: 1500,
  },
  {
    label: '860K views at 37× its channel size: it reached far past the creator’s own followers.',
    state: { screen: 'detail' },
    cursor: { x: 74, y: 46.8 },
    zoom: { scale: 2.1, at: { x: 40, y: 41 } },
    hold: 2400,
  },
  {
    label: 'Each idea comes with why it’s trending and a suggested hook, written in the viewer’s language.',
    state: { screen: 'detail', scroll: 70 },
    cursor: { x: 84, y: 52 },
    zoom: { scale: 1, at: { x: 50, y: 50 } },
    hold: 2600,
  },
  {
    label: '“Write script from this” opens Script setup with the idea attached and its title as the topic.',
    state: { screen: 'setup' },
    cursor: { x: 50, y: 88.6 },
    click: true,
    hold: 1900,
  },
  {
    label: 'Length sets the word budget at 150 words a minute: 30 s asks for about 75 words.',
    state: { screen: 'setup', length: 30 },
    cursor: { x: 30.2, y: 53.9 },
    click: true,
    zoom: { scale: 2.1, at: { x: 50, y: 57 } },
    hold: 1700,
  },
  {
    label: 'Back to 60 s, about 150 words; a draft that comes back too long or short is fixed before you see it.',
    state: { screen: 'setup', length: 60 },
    cursor: { x: 46, y: 53.9 },
    click: true,
    hold: 2400,
  },
  {
    label: 'The script is written on the server in about 10 seconds; if anything fails, no credits are taken.',
    state: { screen: 'generating' },
    // Pressed on the right of the wide Generate button, so the dot then rests on empty glow, not on Cancel.
    cursor: { x: 76, y: 88.6 },
    click: true,
    zoom: { scale: 1, at: { x: 50, y: 50 } },
    hold: STEP_MS * STEPS.length + 500,
  },
  {
    label: `The script opens in the editor: 60 s, ${WORDS} words, a timed hook and four body parts.`,
    state: { screen: 'editor' },
    // No dot over the script while it is read (it would sit on the words).
    cursor: null,
    hold: 2000,
  },
  {
    label: 'The hook runs 0:00–0:03 with a note on why it works; the beam circles it while the editor is open.',
    state: { screen: 'editor' },
    zoom: { scale: 2, at: { x: 50, y: 39 } },
    hold: 2600,
  },
  {
    label: 'Each body part has its timing and a camera cue, and every line stays editable before you record.',
    state: { screen: 'editor', scroll: 300 },
    cursor: { x: 84, y: 55 },
    zoom: { scale: 1, at: { x: 50, y: 50 } },
    hold: 2600,
  },
  {
    label: 'Back on the idea, the line under the button loads the balance again as the screen comes back.',
    state: { screen: 'detail', scroll: 70, credits: AFTER },
    cursor: { x: 7.4, y: 9.5 },
    click: true,
    zoom: { scale: 1, at: { x: 50, y: 50 } },
    hold: 1300,
  },
  {
    label: `It reads ${AFTER}: the 2 credits were taken in the same step that saved the script.`,
    state: { screen: 'detail', scroll: 70, credits: AFTER },
    cursor: null,
    zoom: { scale: 2.3, at: { x: 50, y: 90 } },
    hold: 2800,
  },
]

export default function RostroIdeaToScriptDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro: from a trending idea to a timed script"
      frame="phone"
      canvas={{ w: 390, h: 844 }}
      steps={STEPS_LIST}
      render={(state, api) => <Phone state={state} api={api} />}
      caption={caption}
    />
  )
}
