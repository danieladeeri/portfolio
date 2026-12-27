'use client'

import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { DemoStage, type DemoApi, type DemoStep, type Point } from './stage'
import {
  AI_COLORS,
  BorderBeam,
  Button,
  C,
  Caret,
  Chip,
  COSTS,
  CreditChip,
  Expand,
  Glow,
  Icon,
  IconButton,
  IDEAS,
  RostroAiMark,
  RostroOrb,
  RostroScreen,
  SIA,
  TYPE,
  Txt,
  useReveal,
  type IconName,
} from './rostro-ui'

/*
 * Rostro AI: the chat loop with the same scenes, order and timings as the product,
 * drawn the way the app's own screens draw it.
 */

// ---------- copy ----------

const T = {
  greeting: `Hi ${SIA.name}. What would you like to create today?`,
  // AssistantScreen builds the first one from nicheName('food'), which is "Food".
  suggestions: [
    { icon: 'trending', label: 'Show me trending ideas in Food' },
    { icon: 'link', label: 'Write a script from a post link' },
    { icon: 'hook', label: 'Give me 5 hooks for my next video' },
  ] as { icon: IconName; label: string }[],
  placeholder: 'Ask Rostro AI',
  replyCost: '1 credit a reply',
  disclaimer: 'Rostro AI can make mistakes.',
  live: {
    starting: 'One moment',
    yourTurn: 'Your turn, start talking',
    listening: 'Listening',
    thinking: 'Thinking',
    speaking: 'Speaking',
    interrupt: 'Tap to interrupt',
    prompt: 'Say what you want to make',
  },
  write: 'Write script',
  writeCost: `${COSTS.script} credits`,
  writing: 'Writing your script',
  change: 'Change length or tone',
  balance: (n: number) => `You have ${n} credits.`,
  seconds: '60 seconds',
  lines: '8 lines',
  open: 'Open',
  used: `${COSTS.script} credits used. ${SIA.credits - COSTS.script} left.`,
  followUps: ['Record it now', 'Make the hook shorter', 'Write another'],
}

// The sample conversation.
const ASK1 = 'Something for my café. What’s trending in food right now?'
const REPLY1 = 'Here’s what’s growing in food this week.'
const ASK2 = 'Write a 60 s script on the second one.'
const REPLY2 = 'A 60 second script, friendly and quick.'
const SCRIPT_TITLE = IDEAS[1].title
const WORDS = ASK1.split(' ')

// ---------- the scenes ----------

const ORDER = ['empty', 'live', 'speak', 'think1', 'answer', 'chat', 'type', 'sent', 'cost', 'writing', 'script'] as const
type Scene = (typeof ORDER)[number]
type State = { scene: Scene }
const at = (s: Scene) => ORDER.indexOf(s)

// Cursor targets, in percent of the 390 × 844 canvas (measured on the rendered screen).
const ORB: Point = { x: 87.2, y: 88.2 }
const TYPE_INSTEAD: Point = { x: 25.6, y: 89.3 }
const SEND: Point = { x: 74.4, y: 87.4 }
const WRITE: Point = { x: 50, y: 56.6 }
const WIDE = { scale: 1, at: { x: 50, y: 50 } }

const STEPS: DemoStep<State>[] = [
  {
    label: 'Rostro AI opens on a greeting and three suggestions; the line under the input says each reply costs 1 credit.',
    state: { scene: 'empty' },
    cursor: null,
    hold: 2400,
  },
  {
    label: 'Tapping the orb starts talking live: the voice glow rises and the line under the words says whose turn it is.',
    state: { scene: 'live' },
    cursor: ORB,
    click: true,
    hold: 1200,
  },
  {
    label: 'Sia’s words come up as she speaks. About a second of quiet ends her turn and sends it.',
    state: { scene: 'speak' },
    cursor: null,
    zoom: { scale: 1.7, at: { x: 50, y: 46 } },
    hold: 2800,
  },
  {
    label: 'Rostro AI thinks. The reply comes back whole, not streamed word by word.',
    state: { scene: 'think1' },
    hold: 1300,
  },
  {
    label: 'The answer is spoken aloud, and its idea cards show right in the live view, to tap or talk about.',
    state: { scene: 'answer' },
    zoom: WIDE,
    hold: 2800,
  },
  {
    label: 'Type instead goes back to the chat, where the spoken exchange is already the thread.',
    state: { scene: 'chat' },
    cursor: TYPE_INSTEAD,
    click: true,
    hold: 2800,
  },
  {
    label: 'Sia types a follow-up. While there’s text in the field, the mic becomes a lime Send arrow.',
    state: { scene: 'type' },
    // No dot while typing: it would sit on the words.
    cursor: null,
    zoom: { scale: 1.9, at: { x: 50, y: 88 } },
    hold: 1800,
  },
  {
    label: 'Sent. Rostro AI’s mark moves under her message while the reply is being written.',
    state: { scene: 'sent' },
    cursor: SEND,
    click: true,
    zoom: WIDE,
    hold: 1400,
  },
  {
    label: 'Anything that costs credits asks first: the cost card shows the script’s 2 credits and Sia’s 62.',
    state: { scene: 'cost' },
    zoom: { scale: 1.75, at: { x: 50, y: 60 } },
    hold: 2600,
  },
  {
    label: 'Only this tap spends the 2 credits; it uses the same script writer and charge as Script setup.',
    state: { scene: 'writing' },
    cursor: WRITE,
    click: true,
    hold: 1800,
  },
  {
    label: 'The script comes back as a card to open in the editor, and the header chip counts down to 60.',
    state: { scene: 'script' },
    cursor: null,
    zoom: WIDE,
    hold: 3800,
  },
]

// ---------- local styles ----------

const CSS = `
@keyframes rai-word { from { opacity: 0; transform: translateY(6px); filter: blur(3px); } }
.rai-word { display: inline-block; animation: rai-word 380ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes rai-rise { from { opacity: 0; transform: translateY(14px); } }
.rai-rise { animation: rai-rise 450ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes rai-pill { to { transform: scale(1.045); } }
@keyframes rai-shade { to { rotate: -360deg; } }
@media (prefers-reduced-motion: reduce) { .rai-word, .rai-rise, .rai-anim { animation: none !important; } }
`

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

/** A tappable spot that jumps the demo (a plain box when there is nothing to jump to). */
function Tap({ onClick, label, style, children }: { onClick?: () => void; label: string; style?: CSSProperties; children: ReactNode }) {
  return onClick ? (
    <button type="button" aria-label={label} onClick={onClick} style={{ ...reset, ...style }}>
      {children}
    </button>
  ) : (
    <div style={style}>{children}</div>
  )
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

/** A screen layer: the old one fades out quickly, then the new one fades in, so two screens never overlap. Untouchable while hidden. */
function Layer({ shown, style, children }: { shown: boolean; style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      aria-hidden={!shown}
      inert={!shown}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: shown ? 1 : 0, pointerEvents: shown ? undefined : 'none', transition: shown ? `opacity 420ms ${EASE} 160ms` : `opacity 180ms ${EASE}`, ...style }}
    >
      {children}
    </div>
  )
}

// ---------- chat parts ----------

/** 56 tall: Past chats (36), the still mark as the title, New chat (36) and the credit chip. */
function ChatHeader({ credits, chipKey }: { credits: number; chipKey: string }) {
  return (
    <div style={{ position: 'absolute', top: 54, left: 0, right: 0, height: 56, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px' }}>
      <IconButton icon="history" size={20} fill={36} label="Past chats" />
      <RostroAiMark size={30} animating={false} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
        <IconButton icon="plus" size={20} fill={36} label="New chat" />
        <CreditChip key={chipKey} credits={credits} />
      </div>
    </div>
  )
}

/** AI01: the animated 56 mark, the greeting in Display/S, three 50-tall suggestion rows. */
function Greeting() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 40, padding: '0 16px 20px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '0 8px' }}>
        <RostroAiMark size={56} animating />
        <Txt v="Display/S">{T.greeting}</Txt>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {T.suggestions.map((s) => (
          <div key={s.label} style={{ height: 50, display: 'flex', alignItems: 'center', gap: 16, padding: '0 8px', borderRadius: 999 }}>
            <Icon name={s.icon} size={24} color={C.text2} />
            <Txt v="Body/L" style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {s.label}
            </Txt>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The user's message: a raised bubble on the right, at most 262 wide. */
function Bubble({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <Txt v="Body/L" style={{ maxWidth: 262, padding: '12px 16px', borderRadius: 24, backgroundColor: C.raised, boxSizing: 'border-box' }}>
        {text}
      </Txt>
    </div>
  )
}

/** One idea Rostro AI found: title (two lines at most), lime growth, grey views, chevron. */
function IdeaRow({ title, growth, views }: { title: string; growth: string; views: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 24, backgroundColor: C.surface }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Txt v="Title/XS" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {title}
        </Txt>
        <div style={{ display: 'flex', gap: 12, whiteSpace: 'nowrap' }}>
          <Txt v="Caption" as="span" color={C.lime}>
            {growth}
          </Txt>
          <Txt v="Caption" as="span" color={C.text3}>
            {views}
          </Txt>
        </div>
      </div>
      <Icon name="chevron-right" size={20} color={C.text3} />
    </div>
  )
}

function Ideas() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {IDEAS.map((idea) => (
        <IdeaRow key={idea.title} title={idea.title} growth={idea.growth} views={idea.views} />
      ))}
    </div>
  )
}

/** Copy, Share, Read aloud, More: 22 icons in 44 touch boxes, the first lined up with the text. */
function ReplyActions() {
  return (
    <div style={{ display: 'flex', margin: '-11px 0 -11px -11px' }}>
      {(['copy', 'share', 'volume', 'more'] as const).map((name) => (
        <span key={name} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={name} size={22} color={C.text2} />
        </span>
      ))}
    </div>
  )
}

/** "Rostro AI can make mistakes." under the newest reply only; it moves as the thread grows. */
function Disclaimer({ shown }: { shown: boolean }) {
  return (
    <Expand open={shown}>
      <Txt v="Caption/S" color={C.text3} style={{ paddingTop: 12 }}>
        {T.disclaimer}
      </Txt>
    </Expand>
  )
}

/** AI04: what the script costs, asked before anything is spent. The beam runs round it. */
function CostCard({ writing, balance, onWrite }: { writing: boolean; balance: number; onWrite?: () => void }) {
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 12, padding: 18, borderRadius: 24, backgroundColor: C.surface }}>
      <Button
        label={writing ? T.writing : T.write}
        subLabel={writing ? undefined : T.writeCost}
        subIcon="sparkle"
        disabled={writing}
        onClick={writing ? undefined : onWrite}
      />
      <Button label={T.change} variant="dark" disabled={writing} />
      <Txt v="Caption" color={C.text3} style={{ textAlign: 'center' }}>
        {T.balance(balance)}
      </Txt>
      <BorderBeam palette="colorful" />
    </div>
  )
}

/** AI05: the script Rostro AI wrote, with Open, what it cost and the follow-ups. */
function ScriptReply() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <RostroAiMark size={28} animating={false} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 18, borderRadius: 24, backgroundColor: C.surface }}>
        <span style={{ width: 44, height: 44, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: C.limeSoft }}>
          <Icon name="script" size={22} color={C.lime} />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Txt v="Title/XS">{SCRIPT_TITLE}</Txt>
          <div style={{ display: 'flex', gap: 12 }}>
            <Txt v="Caption" as="span" color={C.text3}>
              {T.seconds}
            </Txt>
            <Txt v="Caption" as="span" color={C.text3}>
              {T.lines}
            </Txt>
          </div>
        </div>
        <span style={{ height: 40, padding: '0 16px', borderRadius: 999, display: 'flex', alignItems: 'center', backgroundColor: C.lime, color: C.onLime, ...TYPE.Label }}>{T.open}</span>
      </div>
      <Txt v="Caption" color={C.text3}>
        {T.used}
      </Txt>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {T.followUps.map((f) => (
          <Chip key={f} label={f} />
        ))}
      </div>
    </div>
  )
}

/** AI03 to AI05: newest at the bottom, older messages pushed up and out of view. */
function Thread({ scene, onWrite }: { scene: Scene; onWrite: () => void }) {
  const i = at(scene)
  const past = (s: Scene) => i >= at(s)
  const balance = scene === 'script' ? SIA.credits - COSTS.script : SIA.credits
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '12px 16px 24px',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 28px)',
        maskImage: 'linear-gradient(to bottom, transparent 0, #000 28px)',
      }}
    >
      <Bubble text={ASK1} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 20 }}>
        <RostroAiMark size={28} animating={false} />
        <Txt v="Body/L">{REPLY1}</Txt>
        <Ideas />
        <div>
          <ReplyActions />
          <Disclaimer shown={!past('sent')} />
        </div>
      </div>
      <Expand open={past('sent')}>
        <div style={{ paddingTop: 20 }}>
          <Bubble text={ASK2} />
        </div>
      </Expand>
      <Expand open={past('sent')}>
        <div style={{ paddingTop: 20 }}>
          {/* While the reply is written the mark moves; then the reply opens under it. */}
          <RostroAiMark size={28} animating={scene === 'sent'} />
          <Expand open={past('cost')}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 }}>
              <Txt v="Body/L">{REPLY2}</Txt>
              <CostCard writing={scene === 'writing'} balance={balance} onWrite={scene === 'cost' ? onWrite : undefined} />
              <div>
                <ReplyActions />
                <Disclaimer shown={scene === 'cost' || scene === 'writing'} />
              </div>
            </div>
          </Expand>
        </div>
      </Expand>
      <Expand open={scene === 'script'}>
        <div style={{ paddingTop: 20 }}>
          <ScriptReply />
          <Disclaimer shown={scene === 'script'} />
        </div>
      </Expand>
    </div>
  )
}

/** The 64 input bar (+, the field, mic or a lime Send arrow, the talk-live orb) and the cost line. */
function InputArea({ field, onOrb, onField, onSend }: { field: string; onOrb?: () => void; onField?: () => void; onSend?: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 16px 42px' }}>
      <div style={{ minHeight: 64, display: 'flex', alignItems: 'center', gap: 4, padding: '0 10px', borderRadius: 32, backgroundColor: C.raised }}>
        <IconButton icon="plus" label="Paste a post link" />
        <Tap onClick={onField} label={T.placeholder} style={{ flex: 1, minWidth: 0, padding: '12px 0', alignSelf: 'stretch', display: 'flex', alignItems: 'center' }}>
          {field ? (
            <Txt v="Body/L" as="span">
              {field}
              <Caret height={20} />
            </Txt>
          ) : (
            <Txt v="Body/L" as="span" color={C.text3}>
              {T.placeholder}
            </Txt>
          )}
        </Tap>
        {field ? <IconButton icon="arrow-up" color={C.lime} label="Send" onClick={onSend} /> : <IconButton icon="mic" label="Voice note" />}
        <Tap onClick={onOrb} label="Talk live" style={{ width: 48, height: 48, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <RostroOrb size={48} />
        </Tap>
      </div>
      <Txt v="Caption/S" color={C.text3} style={{ textAlign: 'center' }}>
        {T.replyCost}
      </Txt>
    </div>
  )
}

// ---------- talking live ----------

const PILL_SWIRL = `conic-gradient(from 90deg, ${AI_COLORS.join(', ')}, ${AI_COLORS[0]})`
const PILL_SHADE =
  'conic-gradient(from 0deg, rgba(11, 11, 11, 0.8) 0deg, rgba(11, 11, 11, 0) 80deg, rgba(11, 11, 11, 0.55) 180deg, rgba(11, 11, 11, 0) 270deg, rgba(11, 11, 11, 0.8) 360deg)'

/** The 120 × 64 live pill: Rostro AI's colours turning in dark glass, black tones sweeping over, glowing with the voice. */
function VoicePill({ voice }: { voice: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="rai-anim"
      style={{
        position: 'relative',
        width: 120,
        height: 64,
        flexShrink: 0,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: C.bg,
        boxShadow: voice ? '0 0 34px 2px rgba(128, 115, 255, 0.75)' : '0 0 24px 0 rgba(128, 115, 255, 0.55)',
        transition: 'box-shadow 400ms ease',
        animation: voice ? 'rai-pill 0.45s ease-in-out infinite alternate' : undefined,
      }}
    >
      <span className="rai-anim" style={{ position: 'absolute', left: -15, top: -43, width: 150, height: 150, borderRadius: '50%', backgroundImage: PILL_SWIRL, filter: 'blur(8px)', animation: 'rui-spin 6s linear infinite' }} />
      <span className="rai-anim" style={{ position: 'absolute', left: -30, top: -58, width: 180, height: 180, borderRadius: '50%', backgroundImage: PILL_SHADE, animation: 'rai-shade 11s linear infinite' }} />
      <span style={{ position: 'absolute', top: 6, left: 22, width: 70, height: 26, borderRadius: '50%', backgroundImage: 'radial-gradient(closest-side, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0))' }} />
      <span style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: 'inset 0 2px 3px 0 rgba(255, 255, 255, 0.5), inset 0 -3px 12px 0 rgba(10, 10, 26, 0.5)' }} />
    </span>
  )
}

function LiveView({ scene, onType }: { scene: Scene; onType?: () => void }) {
  // "One moment" while the microphone opens, then the turn is Sia's.
  const opened = useReveal(1, 1, { run: scene === 'live', delay: 450, key: scene }) === 1
  // Her words come up one at a time over 75% of the scene (the website's timing).
  const heard = useReveal(WORDS.length, 1950, { run: scene === 'speak', delay: 120, key: scene })
  // Off the live scenes the view holds its nearest one, so it fades out (or waits) unchanged.
  const isLive = scene === 'live' || scene === 'speak' || scene === 'think1' || scene === 'answer'
  const view: Scene = isLive ? scene : at(scene) > at('answer') ? 'answer' : 'live'
  const said = view === 'live' ? 0 : view === 'speak' ? heard : WORDS.length
  const cards = view === 'answer'
  const voice = scene === 'speak' || scene === 'answer'

  let status = T.live.yourTurn
  if (scene === 'live' && !opened) status = T.live.starting
  else if (view === 'speak' && said > 0) status = T.live.listening
  else if (view === 'think1') status = T.live.thinking
  else if (view === 'answer') status = T.live.speaking
  // The line is white while it is Sia's turn to talk, grey otherwise.
  const yourTurn = status === T.live.yourTurn || status === T.live.listening

  return (
    <>
      {/* The caption alone: centred between the top and the controls, 32 in, Display/S. */}
      <Layer shown={!cards} style={{ top: 54, bottom: 122, left: 32, right: 32, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
        <Txt v="Display/S" color={said ? C.text : C.text3}>
          {said
            ? WORDS.slice(0, said).map((w, i) => (
                <Fragment key={i}>
                  {i ? ' ' : ''}
                  <span className="rai-word">{w}</span>
                </Fragment>
              ))
            : T.live.prompt}
        </Txt>
        <Txt v="Body/L" color={yourTurn ? C.text : C.text2} style={{ transition: 'color 200ms ease-out' }}>
          {status}
        </Txt>
      </Layer>

      {/* A reply with cards: the words smaller (Title/S) at the top, the cards under them. */}
      <Layer shown={cards} style={{ top: 78, bottom: 122, left: 16, right: 16 }}>
        {cards ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Txt v="Title/S">{REPLY1}</Txt>
              <Txt v="Body/L" color={C.text2}>
                {T.live.speaking}
              </Txt>
              <Txt v="Body/S" color={C.text3}>
                {T.live.interrupt}
              </Txt>
            </div>
            <div className="rai-rise" style={{ marginTop: 20, animationDelay: '120ms' }}>
              <Ideas />
            </div>
          </>
        ) : null}
      </Layer>

      {/* Paste a post link, Type instead, the live pill, Mute, End: 50 circles, 10 apart. */}
      <div style={{ position: 'absolute', top: 722, left: 0, right: 0, height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <IconButton icon="link" fill={50} label="Paste a post link" />
        <IconButton icon="text" fill={50} label="Type instead" onClick={onType} />
        <VoicePill voice={voice} />
        <IconButton icon="mic" fill={50} label="Mute" />
        <IconButton icon="close" fill={50} label="End" onClick={onType} />
      </div>
    </>
  )
}

// ---------- the screen ----------

function Screen({ state, api }: { state: State; api: DemoApi }) {
  const { scene } = state
  const live = scene === 'live' || scene === 'speak' || scene === 'think1' || scene === 'answer'
  const typed = useReveal(ASK2.length, 1120, { run: scene === 'type', delay: 120, key: scene })
  const field = scene === 'type' ? ASK2.slice(0, typed) : ''
  const credits = scene === 'script' ? SIA.credits - COSTS.script : SIA.credits
  // The chip only counts down from writing to the script; any other change sets it straight.
  const chipKey = scene === 'writing' || scene === 'script' ? 'spend' : scene

  return (
    <RostroScreen>
      <style href="rostro-ai-demo" precedence="medium">
        {CSS}
      </style>

      {/* Rostro AI's backdrop on the greeting; the bigger voice glow while talking live. */}
      <Glow kind="greet" visible={scene === 'empty'} />
      <Glow kind="live" visible={live} speaking={scene === 'speak' || scene === 'answer'} />

      {/* The chat (AI01, AI03 to AI05). Talking live replaces the whole screen, header too. */}
      <Layer shown={!live}>
        <ChatHeader credits={credits} chipKey={chipKey} />
        <div style={{ position: 'absolute', top: 110, left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
            <Layer shown={scene === 'empty'}>
              <Greeting />
            </Layer>
            <Layer shown={at(scene) >= at('chat')}>
              <Thread scene={scene} onWrite={() => api.go(at('writing'))} />
            </Layer>
          </div>
          <InputArea
            field={field}
            onOrb={() => api.go(at('live'))}
            onField={scene === 'chat' ? () => api.go(at('type')) : undefined}
            onSend={scene === 'type' ? () => api.go(at('sent')) : undefined}
          />
        </div>
      </Layer>

      {/* Talking live (AI02). */}
      <Layer shown={live}>
        <LiveView scene={scene} onType={scene === 'answer' ? () => api.go(at('chat')) : undefined} />
      </Layer>
    </RostroScreen>
  )
}

export default function RostroAiDemo({ caption }: { caption?: string | null }) {
  return (
    <DemoStage<State>
      title="Rostro AI: just ask"
      frame="phone"
      canvas={{ w: 390, h: 844 }}
      steps={STEPS}
      render={(state, api) => <Screen state={state} api={api} />}
      caption={caption}
    />
  )
}
