import { ArrowButton } from '@/components/buttons'

const CONTRA = 'https://contra.com/danieladeeri'

/**
 * A line illustration of project cards being rebuilt, and a way to see more
 * work on Contra. With no project published it stands in for the cards; with
 * some published (`afterProjects`) it follows them, saying more are on the way.
 * Colours come from the theme (see "work revamp" in globals.css), so it
 * follows dark and light.
 */
export function WorkRevamp({ afterProjects = false }: { afterProjects?: boolean }) {
  return (
    <div>
      {afterProjects ? (
        <p className="t-17 mx-auto mb-8 max-w-[380px] text-balance text-center text-muted md:mb-10">
          More case studies are on the way.
        </p>
      ) : null}
      <div className="rv-frame">
        <RevampIllustration />
      </div>
      <div className="mt-8 flex flex-col items-center text-center md:mt-10">
        <p className="t-17 max-w-[360px] text-balance text-muted">
          {afterProjects
            ? 'In the meantime, you can view more of my work on Contra.'
            : 'In the meantime, you can view some of my work on Contra.'}
        </p>
        <div className="mt-6">
          <ArrowButton href={CONTRA}>View my work on Contra</ArrowButton>
        </div>
      </div>
    </div>
  )
}

/** What the revamp has done so far, shown as a log under the card. */
const STEPS = [
  { label: 'Audit the old case studies', state: 'done' },
  { label: 'Rebuild the project cards', state: 'done' },
  { label: 'Write the new case studies', state: 'active' },
  { label: 'Relaunch the portfolio', state: 'todo' },
] as const

/**
 * Wireframe project cards mid-rebuild, in a design tool, fed by a terminal,
 * with a log of the revamp underneath. Decorative.
 */
function RevampIllustration() {
  const W = 560
  const H = 672
  // the front card, as on the site: a cover and a bar along the bottom
  const card = { x: 90, y: 144, w: 380, h: 220 }
  const right = card.x + card.w
  const bottom = card.y + card.h
  const midX = card.x + card.w / 2
  const midY = card.y + card.h / 2
  const handles = [
    [card.x, card.y], [midX, card.y], [right, card.y],
    [card.x, midY], [right, midY],
    [card.x, bottom], [midX, bottom], [right, bottom],
  ]
  // the log panel under the card
  const log = { x: card.x, y: bottom + 44, w: card.w, h: 188 }
  const done = STEPS.filter((s) => s.state === 'done').length
  // where the cover, bar and arrow sit inside the card
  const cy = card.y + 8 // cover top
  const by = card.y + 164 // bar top
  const barMid = by + 23

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden focusable="false">
      <defs>
        <pattern id="rv-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" className="rv-dot" />
        </pattern>
        <pattern id="rv-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" className="rv-faint" strokeWidth="1.5" />
        </pattern>
        <radialGradient id="rv-fade" cx="50%" cy="50%" r="62%">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rv-hatch-fade" x1="0" x2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id="rv-fade-mask">
          <rect width={W} height={H} fill="url(#rv-fade)" />
        </mask>
        <mask id="rv-hatch-mask">
          <rect x="250" y={cy} width="212" height="148" fill="url(#rv-hatch-fade)" />
        </mask>
      </defs>

      {/* dotted canvas, fading out towards the edges */}
      <rect width={W} height={H} fill="url(#rv-dots)" mask="url(#rv-fade-mask)" />

      {/* the cards stacked behind, as in the My work list */}
      <rect x="150" y={card.y - 34} width="260" height="220" rx="20" className="rv-back" />
      <rect x="120" y={card.y - 18} width="320" height="220" rx="21" className="rv-back" />

      {/* the front card */}
      <rect x={card.x} y={card.y} width={card.w} height={card.h} rx="22" className="rv-card" />
      {/* cover area, the right side still unbuilt */}
      <rect x="98" y={cy} width="364" height="148" rx="16" className="rv-cover" />
      <rect x="250" y={cy} width="212" height="148" fill="url(#rv-hatch)" mask="url(#rv-hatch-mask)" />
      {/* image placeholder */}
      <g transform={`translate(252 ${cy + 50})`} className="rv-stroke" strokeWidth="1.5" fill="none" strokeLinejoin="round" strokeLinecap="round">
        <rect width="56" height="44" rx="8" />
        <path d="M8 36 L22 21 L32 30 L39 24 L48 36" />
        <circle cx="40" cy="13" r="4" />
      </g>
      {/* the bar: logo, title, tagline, arrow */}
      <rect x="100" y={by} width="360" height="46" rx="23" className="rv-bar" />
      <circle cx="124" cy={barMid} r="15" className="rv-logo" />
      <rect x="150" y={barMid - 9} width="112" height="7" rx="3.5" className="rv-text" />
      <rect x="150" y={barMid + 4} width="72" height="6" rx="3" className="rv-text rv-text-soft" />
      <circle cx="436" cy={barMid} r="15" className="rv-stroke" fill="none" strokeWidth="1.25" />
      <path d={`M431 ${barMid + 5} L441 ${barMid - 5} M434 ${barMid - 5} H441 V${barMid + 2}`} className="rv-stroke" fill="none" strokeWidth="1.5" strokeLinecap="round" />

      {/* card to log */}
      <path d={`M${midX} ${bottom + 6} V${log.y}`} className="rv-wire" />
      <path d={`M${midX} ${bottom + 6} V${log.y}`} className="rv-flow" />

      {/* selection box with handles, as in a design tool */}
      <rect x={card.x} y={card.y} width={card.w} height={card.h} rx="22" className="rv-select" />
      {handles.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 4} y={y - 4} width="8" height="8" rx="1.5" className="rv-handle" />
      ))}
      <text x={card.x} y={card.y - 12} className="rv-mono rv-label">
        projects / card.tsx
      </text>
      <text x={right} y={card.y - 12} textAnchor="end" className="rv-mono rv-label">
        380 × 220
      </text>

      {/* the revamp log */}
      <rect x={log.x} y={log.y} width={log.w} height={log.h} rx="20" className="rv-chip" />
      <text x={log.x + 22} y={log.y + 29} className="rv-mono rv-muted-fill">
        revamp.log
      </text>
      <text x={log.x + log.w - 22} y={log.y + 29} textAnchor="end" className="rv-mono rv-muted-fill">
        {done} of {STEPS.length} done
      </text>
      <line x1={log.x} x2={log.x + log.w} y1={log.y + 46} y2={log.y + 46} className="rv-faint" />
      {STEPS.map((step, i) => {
        const y = log.y + 76 + i * 32 // text baseline
        const c = { x: log.x + 30, y: y - 4.5 }
        return (
          <g key={step.label}>
            {step.state === 'done' && (
              <>
                <circle cx={c.x} cy={c.y} r="8" className="rv-check" />
                <path d={`M${c.x - 3.5} ${c.y} L${c.x - 1} ${c.y + 2.6} L${c.x + 3.8} ${c.y - 2.6}`} className="rv-check-mark" />
              </>
            )}
            {step.state === 'active' && <circle cx={c.x} cy={c.y} r="7.5" className="rv-spin" />}
            {step.state === 'todo' && <circle cx={c.x} cy={c.y} r="7.5" className="rv-todo" />}
            <text x={log.x + 50} y={y} className={`rv-sans ${step.state === 'active' ? 'rv-ink-fill' : 'rv-muted-fill'}`}>
              {step.label}
            </text>
            {step.state === 'active' && (
              <text x={log.x + log.w - 22} y={y} textAnchor="end" className="rv-mono rv-muted-fill">
                in progress
              </text>
            )}
          </g>
        )
      })}

      {/* terminal feeding the card */}
      <path d={`M60 52 V${midY - 18} Q60 ${midY} 78 ${midY} H${card.x - 6}`} className="rv-wire" />
      <path d={`M60 52 V${midY - 18} Q60 ${midY} 78 ${midY} H${card.x - 6}`} className="rv-flow" />
      <rect x="24" y="22" width="206" height="30" rx="15" className="rv-chip" />
      <text x="40" y="41.5" className="rv-mono">
        <tspan className="rv-muted-fill">$ </tspan>
        <tspan className="rv-ink-fill">projects rebuild </tspan>
        <tspan className="rv-muted-fill">--all</tspan>
      </text>

      {/* status */}
      <rect x="390" y="22" width="146" height="30" rx="15" className="rv-chip" />
      <text x="463" y="41.5" textAnchor="middle" className="rv-sans rv-ink-fill">
        Revamp in progress
      </text>

      {/* progress, centred along the bottom */}
      <rect x={(W - 184) / 2} y={H - 52} width="184" height="30" rx="15" className="rv-chip" />
      <text x={(W - 184) / 2 + 16} y={H - 32.5} className="rv-sans rv-muted-fill">
        Rebuilding
      </text>
      <rect x={(W - 184) / 2 + 94} y={H - 40} width="74" height="6" rx="3" className="rv-track" />
      <rect x={(W - 184) / 2 + 94} y={H - 40} width="74" height="6" rx="3" className="rv-accent-fill rv-progress" />

      {/* someone at work on it: drawn with the pointer's tip at 0,0; the
          stylesheet moves it around the card and the log (rv-wander) */}
      <g className="rv-cursor">
        <path d="M0 0 L0 17 L5 12.5 L8.5 20 L11.5 18.7 L8 11.5 L14 11.5 Z" className="rv-cursor-arrow" />
        <rect x="10" y="20" width="58" height="22" rx="11" className="rv-tag" />
        <text x="39" y="35" textAnchor="middle" className="rv-sans rv-on-tag">
          Daniel
        </text>
      </g>
    </svg>
  )
}
