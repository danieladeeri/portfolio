'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState, type CSSProperties, type ReactNode } from 'react'

import { AskRostroAi, HookBankCard, layer, lengthLabel, LENGTHS, Panel, Pinned, row, TONES, wordsFor } from './rostro-idea-to-script'
import { Button, C, Caret, Chip, COSTS, CreditChip, Glow, Header, Icon, IconButton, IdeaCard, IDEAS, LinkBar, NICHES, PageTitle, RegionChip, RostroScreen, Sheet, SIA, TabBar, Tag, ThinkingOrb, Txt, TYPE, UPDATED, useReveal, type IconName } from './rostro-ui'
import { DemoStage, type DemoApi, type DemoStep } from './stage'

/*
 * Rostro: every way to start a script. A pasted post link, the hook bank, a topic of
 * your own, a script you already have, and asking Rostro AI, next to trending ideas.
 * Layout and copy follow the app.
 */

type ScreenName = 'home' | 'reading' | 'post' | 'hooks' | 'hookSetup' | 'scripts' | 'topic' | 'write'
type State = { screen: ScreenName; pasted?: boolean; filter?: 'All' | 'Curiosity'; typed?: boolean; sheet?: boolean }

const W = 390
const LINK = 'tiktok.com/@corner.cafe/video/74…'

const HOOKS = [
  { group: 'Call it out', pattern: 'Stop [doing a common thing]. Do this instead.', example: 'Stop rinsing your rice. Do this instead.' },
  { group: 'Relatable', pattern: 'POV: you [relatable moment].', example: 'POV: you open the fridge for the fifth time tonight' },
  { group: 'How to', pattern: 'How to [get a result] in [time].', example: 'How to pack for a two-week trip in 15 minutes' },
  { group: 'Ranking', pattern: 'Rating [things] out of 10.', example: 'Rating every taco I ate in Mexico City out of 10' },
  { group: 'My story', pattern: 'A day in my life as a [role].', example: 'A day in my life as a delivery rider in Jakarta' },
  { group: 'Curiosity', pattern: 'I asked [number] [people] about [topic]. Here’s what they said.', example: 'I asked 20 grandmothers in Cairo for their best advice' },
  { group: 'Curiosity', pattern: 'Watch this before you [action].', example: 'Watch this before you buy a used phone' },
  { group: 'Curiosity', pattern: 'This is your sign to [action].', example: 'This is your sign to book the solo trip' },
  { group: 'Curiosity', pattern: 'I only just found out [fact].', example: 'I only just found out you can freeze cooked rice' },
  { group: 'Curiosity', pattern: 'You won’t believe what [thing] can do.', example: 'You won’t believe what a cheap ring light can do' },
]
const PICKED = HOOKS[5]
const GROUPS = ['All', 'Curiosity', 'Call it out', 'Relatable', 'How to', 'Ranking'] as const

/** A hook in white with its blanks in lime. */
function Pattern({ text, oneLine }: { text: string; oneLine?: boolean }) {
  return (
    <Txt v="Title/XS" style={oneLine ? { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } : undefined}>
      {text.split(/(\[[^\]]+\])/).map((part, i) => (part.startsWith('[') ? <span key={i} style={{ color: C.lime }}>{part}</span> : part))}
    </Txt>
  )
}

/** Text that types itself in, with the app's lime caret. */
function Typed({ text, on, placeholder, ms = 34 }: { text: string; on?: boolean; placeholder: string; ms?: number }) {
  const n = useReveal(text.length, on ? ms * text.length : 0, { delay: on ? 250 : 0, key: `${text}-${on}` })
  if (!on) return <span style={{ color: C.text3 }}>{placeholder}</span>
  return (
    <>
      {text.slice(0, n)}
      <Caret height={18} />
    </>
  )
}

// ---------- screens ----------

function Home({ pasted, api }: { pasted?: boolean; api: DemoApi }) {
  return (
    <>
      <PageTitle title={SIA.greeting} accessory={<CreditChip credits={SIA.credits} />} />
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
        <LinkBar value={pasted ? LINK : undefined} onPaste={() => api.go(1)} />
        <HookBankCard onClick={() => api.go(4)} />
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
              <IdeaCard key={idea.rank} idea={idea} style={{ width: '100%', boxSizing: 'border-box' }} />
            ))}
          </div>
        </div>
      </div>
      <AskRostroAi />
      <TabBar active="home" />
    </>
  )
}

const READ_STEPS = ['Opening the link', 'Reading the caption', 'Finding the hook and structure', 'Setting up your script'] as const

function Reading() {
  const current = useReveal(READ_STEPS.length - 1, 560 * (READ_STEPS.length - 1), { delay: 560, key: 'reading' })
  return (
    <>
      <Glow kind="working" />
      <div style={{ position: 'absolute', top: 200, left: 24, right: 24 }}>
        <ThinkingOrb size={64} />
        <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Txt v="Display/L">Reading the post</Txt>
          <Txt v="Body/S" color={C.text2}>
            {LINK}
          </Txt>
        </div>
        <div style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {READ_STEPS.map((label, i) => (
            <div key={label} style={{ ...row, gap: 12 }}>
              <span style={{ width: 22, height: 22, borderRadius: 999, flexShrink: 0, backgroundColor: i < current ? C.lime : i === current ? C.limeSoft : C.border, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color 200ms ease-out' }}>
                {i <= current ? <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: i < current ? C.onLime : C.lime }} /> : null}
              </span>
              <Txt v="Body/M" color={i < current ? C.text2 : i === current ? C.text : C.text3} style={{ transition: 'color 200ms ease-out' }}>
                {label}
              </Txt>
            </div>
          ))}
        </div>
        <Txt v="Caption" color={C.text3} style={{ marginTop: 34 }}>
          A few seconds. Reading a link is free.
        </Txt>
      </div>
    </>
  )
}

function PostPreview({ api }: { api: DemoApi }) {
  return (
    <>
      <Header title="From a post" left="back" onLeft={() => api.go(0)} />
      <div style={{ position: 'absolute', top: 118, left: 0, right: 0 }}>
        <div style={{ display: 'flex', gap: 14, margin: '0 16px', padding: 12, borderRadius: 24, backgroundColor: C.surface }}>
          <span style={{ position: 'relative', width: 72, height: 128, borderRadius: 12, flexShrink: 0, backgroundImage: `url(${IDEAS[1].media})`, backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play" size={20} />
            <span style={{ position: 'absolute', left: 6, bottom: 6 }}>
              <Icon name="tiktok" size={16} />
            </span>
          </span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Txt v="Label" color={C.text2}>
              @corner.cafe on TikTok
            </Txt>
            <Txt v="Body/S">We asked the whole team what they drink when nobody’s watching. Wait for Sam’s answer.</Txt>
            <Txt v="Caption" color={C.text3}>
              412K views, 3 days ago
            </Txt>
          </div>
        </div>
        <div style={{ padding: '16px 24px 0' }}>
          <Txt v="Label" color={C.text2}>
            What we’ll use
          </Txt>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {['The idea and angle', 'How the hook opens', 'The structure and pacing'].map((t) => (
              <div key={t} style={{ ...row, gap: 10 }}>
                <Icon name="check" size={18} color={C.lime} />
                <Txt v="Body/M">{t}</Txt>
              </div>
            ))}
          </div>
          <Txt v="Body/S" color={C.text3} style={{ marginTop: 18 }}>
            Your script is written fresh in your words. We never copy the post.
          </Txt>
        </div>
      </div>
      <Pinned>
        <Button label="Use this post" variant="lime" />
        <Button label="Paste another link" variant="raised" onClick={() => api.go(0)} />
      </Pinned>
    </>
  )
}

function HookBank({ filter, api }: { filter: 'All' | 'Curiosity'; api: DemoApi }) {
  const reduce = useReducedMotion()
  const shown = filter === 'All' ? HOOKS.slice(0, 6) : HOOKS.filter((h) => h.group === filter)
  return (
    <>
      <Header title="Hook bank" left="back" onLeft={() => api.go(0)} />
      <div style={{ position: 'absolute', top: 106, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
        <Txt v="Body/S" color={C.text2} style={{ padding: '8px 24px 0' }}>
          Proven ways to open a video. Pick one and we’ll write the rest.
        </Txt>
        <div style={{ ...row, gap: 6, padding: '12px 24px' }}>
          {GROUPS.map((g) => (
            <span key={g} style={{ flexShrink: 0 }}>
              <Chip size="small" label={g} selected={g === filter} onClick={g === 'All' ? () => api.go(4) : g === 'Curiosity' ? () => api.go(5) : undefined} />
            </span>
          ))}
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={filter} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }} style={{ padding: '2px 24px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {shown.map((h) => (
              <div key={h.pattern} onClick={h === PICKED ? () => api.go(6) : undefined} style={{ ...row, gap: 12, padding: '16px 14px 16px 16px', borderRadius: 24, backgroundColor: C.surface, cursor: h === PICKED ? 'pointer' : undefined }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <Txt v="Caption/S" color={C.text3}>
                    {h.group}
                  </Txt>
                  <Pattern text={h.pattern} />
                  <Txt v="Caption" color={C.text2} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {h.example}
                  </Txt>
                </div>
                <Icon name="chevron-right" size={20} color={C.text3} />
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  )
}

function LengthAndTone() {
  return (
    <>
      <Panel
        label="Length"
        trailing={
          <Txt v="Caption/S" color={C.text3} as="span">
            About {wordsFor(60)} words
          </Txt>
        }
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {LENGTHS.map((s) => (
            <Chip key={s} size="medium" label={lengthLabel(s)} selected={s === 60} />
          ))}
          <Chip size="medium" label="Custom" />
        </div>
      </Panel>
      <Panel label="Tone">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TONES.map((t) => (
            <Chip key={t} size="small" label={t} selected={t === 'Casual'} />
          ))}
        </div>
      </Panel>
    </>
  )
}

function Setup({ kind, typed, api }: { kind: 'hook' | 'topic'; typed?: boolean; api: DemoApi }) {
  const hook = kind === 'hook'
  return (
    <>
      <Header title="New script" left="back" onLeft={() => api.go(hook ? 5 : 7)} />
      <div style={{ position: 'absolute', top: 106, left: 0, right: 0, padding: '8px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {hook ? (
          <Panel
            label="Hook"
            actions={
              <Txt v="Label" color={C.lime} as="span">
                Change
              </Txt>
            }
          >
            <div style={{ display: 'flex', gap: 12, padding: 8, borderRadius: 16, backgroundColor: C.raised }}>
              <span style={{ width: 34, height: 60, borderRadius: 8, flexShrink: 0, backgroundColor: C.limeSoft, color: C.lime, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="hook" size={20} />
              </span>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <Txt v="Caption/XS" color={C.text3}>
                  {PICKED.group}
                </Txt>
                <Pattern text={PICKED.pattern} oneLine />
              </div>
            </div>
          </Panel>
        ) : (
          <Panel label="Based on">
            <div style={{ display: 'flex', gap: 8 }}>
              <Chip size="medium" label="Pick an idea" />
              <Chip size="medium" label="Paste a link" />
            </div>
          </Panel>
        )}
        <Panel label="Topic" accessory={<IconButton icon="mic" size={20} fill={44} style={{ margin: '-14px 0' }} />}>
          <Txt v="Body/L" style={{ minHeight: 24 }}>
            <Typed text={hook ? 'What my regulars order' : 'Why I closed my café on Mondays'} on={typed} placeholder="What’s your video about?" />
          </Txt>
          {hook ? (
            <Txt v="Caption/S" color={C.text2}>
              We’ll fill the hook’s blanks with your topic.
            </Txt>
          ) : null}
        </Panel>
        <LengthAndTone />
      </div>
      <Pinned>
        <Button label="Generate script" variant="lime" subLabel={`${COSTS.script} credits`} subIcon="sparkle" />
        <Txt v="Caption/S" color={C.text3} style={{ textAlign: 'center' }}>
          You have {SIA.credits} credits
        </Txt>
      </Pinned>
    </>
  )
}

const SAVED: { title: string; length: string; icon: IconName }[] = [
  { title: 'What a barista orders on their day off', length: '60 s', icon: 'sparkle' },
  { title: 'Three mistakes with iced coffee', length: '30 s', icon: 'hook' },
  { title: 'My 5 a.m. opening routine', length: '90 s', icon: 'script' },
  { title: 'The best pastry on our street', length: '60 s', icon: 'link' },
]

function Scripts({ sheet, api }: { sheet?: boolean; api: DemoApi }) {
  const option = (icon: IconName, title: string, sub: string, onClick?: () => void, tag?: string) => (
    <div onClick={onClick} style={{ minHeight: 68, ...row, gap: 14, padding: '0 16px', borderRadius: 24, backgroundColor: C.raised, cursor: onClick ? 'pointer' : undefined }}>
      <Icon name={icon} size={22} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Txt v="Body/M">{title}</Txt>
        <Txt v="Caption" color={C.text2}>
          {sub}
        </Txt>
      </div>
      {tag ? <Tag text={tag} color="limeSoft" /> : null}
      <Icon name="chevron-right" size={22} color={C.text3} />
    </div>
  )
  return (
    <>
      <PageTitle title="Scripts" accessory={<span onClick={() => api.go(7)} style={{ width: 40, height: 40, borderRadius: 999, backgroundColor: C.lime, color: C.onLime, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Icon name="plus" size={22} /></span>} />
      <div style={{ position: 'absolute', top: 122, left: 16, right: 16 }}>
        <div style={{ ...row, gap: 6 }}>
          {['All', 'Drafts', 'Recorded'].map((f) => (
            <Chip key={f} size="small" label={f} selected={f === 'All'} />
          ))}
        </div>
        <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {SAVED.map((s) => (
            <div key={s.title} style={{ height: 150, boxSizing: 'border-box', padding: 16, borderRadius: 24, backgroundColor: C.surface, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <Txt v="Title/XS">{s.title}</Txt>
              <div style={{ ...row, justifyContent: 'space-between' }}>
                <Txt v="Caption" color={C.text2} as="span">
                  {s.length}
                </Txt>
                <Icon name={s.icon} size={18} color={C.text2} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <TabBar active="scripts" />
      <Sheet open={!!sheet} title="New script">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {option('sparkle', 'Generate with AI', 'From an idea or topic', () => api.go(8), `${COSTS.script} credits`)}
          {option('script', 'Write or paste', 'Start from a blank page', () => api.go(9))}
          {option('link', 'From a link', 'Get inspired by a post', () => api.go(1))}
          {option('hook', 'From a hook', 'Proven openings to start from', () => api.go(4))}
        </div>
      </Sheet>
    </>
  )
}

const OWN = 'Everyone asks why the lights are off on a Monday. It isn’t because business is slow. Monday is the day I bake for the week, call my mum, and drink a coffee sitting down.'

function Write({ typed, api }: { typed?: boolean; api: DemoApi }) {
  const words = OWN.split(' ').length
  const n = useReveal(words, typed ? 2200 : 0, { delay: typed ? 250 : 0, key: `own-${typed}` })
  const count = typed ? n : 0
  const chip: CSSProperties = { ...row, gap: 6, height: 36, padding: '0 12px', borderRadius: 999, backgroundColor: C.raised }
  return (
    <>
      <Header title="New script" left="back" onLeft={() => api.go(7)} />
      <div style={{ position: 'absolute', top: 106, left: 24, right: 24 }}>
        <div style={{ ...row, gap: 12, height: 44, borderBottom: `1px solid ${C.border}` }}>
          <Txt v="Caption" color={C.text2} as="span">
            {Math.round((count / 150) * 60)} s
          </Txt>
          <Txt v="Caption" color={C.text2} as="span">
            {count} words
          </Txt>
        </div>
        <p style={{ ...TYPE['Body/L'], margin: '20px 0 0', color: count ? C.text : C.text3 }}>
          {count ? OWN.split(' ').slice(0, count).join(' ') : 'Start writing, or paste your script here.'}
          <Caret height={20} />
        </p>
        {count ? null : (
          <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
            <span style={chip}>
              <Icon name="copy" size={18} />
              <Txt v="Label" as="span">
                Paste
              </Txt>
            </span>
            <span style={chip}>
              <Icon name="mic" size={18} />
              <Txt v="Label" as="span">
                Speak
              </Txt>
            </span>
          </div>
        )}
      </div>
      <Pinned>
        <Button label="Continue to teleprompter" variant={count ? 'lime' : 'raised'} />
      </Pinned>
    </>
  )
}

// ---------- navigation ----------

const DEPTH: Record<ScreenName, number> = { home: 0, scripts: 0, reading: 1, hooks: 1, topic: 1, write: 1, post: 2, hookSetup: 2 }

function Phone({ state, api }: { state: State; api: DemoApi }) {
  const reduce = useReducedMotion()
  const [nav, setNav] = useState({ screen: state.screen, dir: 0 })
  if (nav.screen !== state.screen) setNav({ screen: state.screen, dir: Math.sign(DEPTH[state.screen] - DEPTH[nav.screen]) })
  const dir = nav.screen === state.screen ? nav.dir : Math.sign(DEPTH[state.screen] - DEPTH[nav.screen])
  const t = reduce ? { duration: 0 } : dir === 0 ? { duration: 0.15, ease: 'easeOut' as const } : { duration: 0.42, ease: [0.32, 0.72, 0, 1] as const }

  let screen: ReactNode
  if (state.screen === 'home') screen = <Home pasted={state.pasted} api={api} />
  else if (state.screen === 'reading') screen = <Reading />
  else if (state.screen === 'post') screen = <PostPreview api={api} />
  else if (state.screen === 'hooks') screen = <HookBank filter={state.filter ?? 'All'} api={api} />
  else if (state.screen === 'hookSetup') screen = <Setup kind="hook" typed={state.typed} api={api} />
  else if (state.screen === 'scripts') screen = <Scripts sheet={state.sheet} api={api} />
  else if (state.screen === 'topic') screen = <Setup kind="topic" typed={state.typed} api={api} />
  else screen = <Write typed={state.typed} api={api} />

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

const FULL = { scale: 1, at: { x: 50, y: 50 } }

const STEPS: DemoStep<State>[] = [
  { label: 'Home puts four ways to start on one screen: a post link, a hook, a trending idea, or Rostro AI.', state: { screen: 'home' }, cursor: null, hold: 2800 },
  { label: 'Saw a post you like? Paste its link from TikTok, Instagram or YouTube.', state: { screen: 'home', pasted: true }, cursor: { x: 88, y: 28.4 }, click: true, zoom: { scale: 1.6, at: { x: 50, y: 30 } }, hold: 1900 },
  { label: 'Rostro reads the post for free and works out how it opens and how it’s built.', state: { screen: 'reading' }, cursor: null, zoom: FULL, hold: 2700 },
  { label: 'It uses the idea, the way the hook opens and the pacing. The words are always new.', state: { screen: 'post' }, cursor: null, zoom: { scale: 1.35, at: { x: 50, y: 30 } }, hold: 3000 },
  { label: 'Not sure how to open? The hook bank holds 65 proven openings in nine groups.', state: { screen: 'hooks', filter: 'All' }, cursor: { x: 50, y: 38 }, click: true, zoom: FULL, hold: 2800 },
  { label: 'Filter by the kind of hook. The lime words are the blanks your topic fills.', state: { screen: 'hooks', filter: 'Curiosity' }, cursor: { x: 24, y: 19.4 }, click: true, zoom: { scale: 1.4, at: { x: 50, y: 30 } }, hold: 2800 },
  { label: 'Pick one, add a topic, and Rostro writes a full script that starts with that hook.', state: { screen: 'hookSetup', typed: true }, cursor: { x: 50, y: 28 }, click: true, zoom: { scale: 1.35, at: { x: 50, y: 28 } }, hold: 3000 },
  { label: 'The New script sheet gathers the rest: AI from an idea or topic, your own words, a link or a hook.', state: { screen: 'scripts', sheet: true }, cursor: null, zoom: FULL, hold: 3000 },
  { label: 'Already know what to say? Type a topic, or tap the mic and say it.', state: { screen: 'topic', typed: true }, cursor: { x: 50, y: 65 }, click: true, zoom: { scale: 1.35, at: { x: 50, y: 28 } }, hold: 3000 },
  { label: 'Or skip the AI: write your own script, paste one or dictate it, and go straight to the teleprompter.', state: { screen: 'write', typed: true }, cursor: null, zoom: { scale: 1.25, at: { x: 50, y: 30 } }, hold: 3600 },
  { label: 'And when it’s easier to just ask, Rostro AI finds ideas, hooks and scripts by chat or by voice.', state: { screen: 'home' }, cursor: { x: 86, y: 84.5 }, zoom: { scale: 1.6, at: { x: 72, y: 82 } }, hold: 3200 },
]

export default function RostroWaysInDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro: every way to start a script"
      frame="phone"
      canvas={{ w: W, h: 844 }}
      steps={STEPS}
      render={(state, api) => <Phone state={state} api={api} />}
      caption={caption}
    />
  )
}
