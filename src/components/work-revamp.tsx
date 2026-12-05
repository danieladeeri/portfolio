import { ArrowButton } from '@/components/buttons'

const CONTRA = 'https://contra.com/danieladeeri'

/**
 * Stands in for the project cards while no project is published: a line
 * illustration of the cards being rebuilt, and a way to see work on Contra.
 * Shown automatically whenever the CMS has no published projects; publishing
 * one brings the cards back. Colours come from the theme (see "work revamp"
 * in globals.css), so it follows dark and light.
 */
export function WorkRevamp() {
  return (
    <div>
      <div className="rv-frame">
        <RevampIllustration />
      </div>
      <div className="mt-8 flex flex-col items-center text-center md:mt-10">
        <p className="t-17 max-w-[360px] text-balance text-muted">
          In the meantime, you can view some of my work on Contra.
        </p>
        <div className="mt-6">
          <ArrowButton href={CONTRA}>View my work on Contra</ArrowButton>
        </div>
      </div>
    </div>
  )
}

/** Wireframe project cards mid-rebuild, in a design tool, fed by a terminal. Decorative. */
function RevampIllustration() {
  // the front card, as on the site: a cover and a bar along the bottom
  const card = { x: 90, y: 104, w: 380, h: 220 }
  const right = card.x + card.w
  const bottom = card.y + card.h
  const midX = card.x + card.w / 2
  const midY = card.y + card.h / 2
  const handles = [
    [card.x, card.y], [midX, card.y], [right, card.y],
    [card.x, midY], [right, midY],
    [card.x, bottom], [midX, bottom], [right, bottom],
  ]

  return (
    <svg viewBox="0 0 560 392" className="block h-auto w-full" aria-hidden focusable="false">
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
          <rect width="560" height="392" fill="url(#rv-fade)" />
        </mask>
        <mask id="rv-hatch-mask">
          <rect x="250" y="112" width="212" height="148" fill="url(#rv-hatch-fade)" />
        </mask>
      </defs>

      {/* dotted canvas, fading out towards the edges */}
      <rect width="560" height="392" fill="url(#rv-dots)" mask="url(#rv-fade-mask)" />

      {/* a faint constellation, bottom left */}
      <g className="rv-faint" strokeWidth="1">
        <path d="M34 284 L72 318 L48 360 M72 318 L118 352" fill="none" />
      </g>
      <circle cx="34" cy="284" r="2" className="rv-soft-fill" />
      <circle cx="48" cy="360" r="1.5" className="rv-soft-fill" />
      <circle cx="118" cy="352" r="1.5" className="rv-soft-fill" />
      <circle cx="72" cy="318" r="2.5" className="rv-soft-fill" />
      <circle cx="522" cy="146" r="2" className="rv-soft-fill" />
      <circle cx="506" cy="92" r="1.5" className="rv-soft-fill" />
      <circle cx="538" cy="300" r="1.5" className="rv-soft-fill" />

      {/* the cards stacked behind, as in the My work list */}
      <rect x="150" y="70" width="260" height="220" rx="20" className="rv-back" />
      <rect x="120" y="86" width="320" height="220" rx="21" className="rv-back" />

      {/* the front card */}
      <rect x={card.x} y={card.y} width={card.w} height={card.h} rx="22" className="rv-card" />
      {/* cover area, the right side still unbuilt */}
      <rect x="98" y="112" width="364" height="148" rx="16" className="rv-cover" />
      <rect x="250" y="112" width="212" height="148" fill="url(#rv-hatch)" mask="url(#rv-hatch-mask)" />
      {/* image placeholder */}
      <g transform="translate(252 162)" className="rv-stroke" strokeWidth="1.5" fill="none" strokeLinejoin="round" strokeLinecap="round">
        <rect width="56" height="44" rx="8" />
        <path d="M8 36 L22 21 L32 30 L39 24 L48 36" />
        <circle cx="40" cy="13" r="4" />
      </g>
      {/* the bar: logo, title, tagline, arrow */}
      <rect x="100" y="268" width="360" height="46" rx="23" className="rv-bar" />
      <circle cx="124" cy="291" r="15" className="rv-logo" />
      <rect x="150" y="282" width="112" height="7" rx="3.5" className="rv-text" />
      <rect x="150" y="295" width="72" height="6" rx="3" className="rv-text rv-text-soft" />
      <circle cx="436" cy="291" r="15" className="rv-stroke" fill="none" strokeWidth="1.25" />
      <path d="M431 296 L441 286 M434 286 H441 V293" className="rv-stroke" fill="none" strokeWidth="1.5" strokeLinecap="round" />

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

      {/* terminal feeding the card */}
      <path d={`M60 52 V196 Q60 ${midY} 78 ${midY} H${card.x - 6}`} className="rv-wire" />
      <path d={`M60 52 V196 Q60 ${midY} 78 ${midY} H${card.x - 6}`} className="rv-flow" />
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

      {/* someone at work on it: drawn with the pointer's tip at 0,0; the
          stylesheet moves it around the card (rv-wander) */}
      <g className="rv-cursor">
        <path d="M0 0 L0 17 L5 12.5 L8.5 20 L11.5 18.7 L8 11.5 L14 11.5 Z" className="rv-cursor-arrow" />
        <rect x="10" y="20" width="58" height="22" rx="11" className="rv-tag" />
        <text x="39" y="35" textAnchor="middle" className="rv-sans rv-on-tag">
          Daniel
        </text>
      </g>

      {/* progress, bottom right */}
      <rect x="352" y="342" width="184" height="30" rx="15" className="rv-chip" />
      <text x="368" y="361.5" className="rv-sans rv-muted-fill">
        Rebuilding
      </text>
      <rect x="446" y="354" width="74" height="6" rx="3" className="rv-track" />
      <rect x="446" y="354" width="74" height="6" rx="3" className="rv-accent-fill rv-progress" />
    </svg>
  )
}
