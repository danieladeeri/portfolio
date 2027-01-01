import { MONTHS } from '@/lib/finance-types'

import { dollars } from './money'

const short = (v: number) => (Math.abs(v) >= 1000 ? `${v < 0 ? '-' : ''}$${(Math.abs(v) / 1000).toFixed(1)}k` : dollars(Math.round(v)))

/** Savings added up month by month. `points` has one value per month so far. */
export function SavingsLine({ points }: { points: number[] }) {
  const W = 560
  const H = 250
  const max = Math.max(...points, 1)
  const min = Math.min(...points, 0)
  const x = (i: number) => 12 + (i * (W - 24)) / 11
  const y = (v: number) => 18 + (1 - (v - min) / (max - min)) * (H - 46)
  const curve = points
    .map((v, i) => {
      if (!i) return `M${x(0)},${y(v)}`
      const half = (x(i - 1) + x(i)) / 2
      return `C${half},${y(points[i - 1])} ${half},${y(v)} ${x(i)},${y(v)}`
    })
    .join('')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Savings added up: ${points.map((v, i) => `${MONTHS[i]} ${dollars(v)}`).join(', ')}`}>
      <defs>
        <linearGradient id="fin-area" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--green)" stopOpacity=".28" />
          <stop offset="1" stopColor="var(--green)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1="0" x2={W} y1={18 + (i * (H - 46)) / 3} y2={18 + (i * (H - 46)) / 3} stroke="var(--line)" />
      ))}
      {points.length > 1 && <path d={`${curve}L${x(points.length - 1)},${H - 28}L${x(0)},${H - 28}Z`} fill="url(#fin-area)" />}
      <path d={curve} fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" />
      {points.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r="3.5" fill="var(--page)" stroke="var(--green)" strokeWidth="2" />
          <text x={x(i)} y={y(v) - 9} fontSize="10.5" fill="var(--ink)" textAnchor={i === 0 ? 'start' : i === 11 ? 'end' : 'middle'}>
            {short(v)}
          </text>
        </g>
      ))}
      {MONTHS.map((name, i) => (
        <text key={name} x={x(i)} y={H - 6} fontSize="11" fill="var(--fin-faint)" textAnchor="middle">
          {name.slice(0, 3)}
        </text>
      ))}
    </svg>
  )
}

const COLORS = {
  income: ['#3fc56d', '#8be0a8', '#1f8a47', '#c4f0d2', '#2f6e45', '#5aa377'],
  expense: ['#ff8a7a', '#ffb9ae', '#d9604f', '#ffd9d3', '#a8483a', '#f29ac0', '#f2a65a', '#c79a7b'],
}

/** Totals by tag. Rows without a tag are shown as "No tag". */
export function Donut({ kind, totals }: { kind: 'income' | 'expense'; totals: [string, number][] }) {
  const sum = totals.reduce((t, [, v]) => t + v, 0)
  const R = 62
  const round = 2 * Math.PI * R
  const tagged = totals.filter(([name]) => name !== 'No tag').map(([name]) => name)
  const parts = totals.map(([name, value], i) => ({
    name,
    value,
    color: name === 'No tag' ? '#4a4a4a' : COLORS[kind][tagged.indexOf(name) % COLORS[kind].length],
    length: (value / sum) * round,
    start: (totals.slice(0, i).reduce((t, [, v]) => t + v, 0) / sum) * round,
  }))
  const legend = parts.slice(0, 5).map(({ name, value, color }) => ({ name, value, color }))
  const rest = parts.slice(5)
  if (rest.length) legend.push({ name: `${rest.length} more`, value: rest.reduce((t, p) => t + p.value, 0), color: '#2f2f2f' })

  return (
    <>
      <div className="donut">
        <svg width="160" height="160" viewBox="0 0 160 160" aria-hidden>
          {parts.length === 0 && <circle r={R} cx="80" cy="80" fill="none" stroke="var(--line)" strokeWidth="20" />}
          {parts.map((p) => (
            <circle
              key={p.name}
              r={R}
              cx="80"
              cy="80"
              fill="none"
              stroke={p.color}
              strokeWidth="20"
              strokeDasharray={`${parts.length === 1 ? p.length : Math.max(p.length - 2, 1)} ${round}`}
              strokeDashoffset={-p.start}
              transform="rotate(-90 80 80)"
            />
          ))}
        </svg>
        <b>{dollars(Math.round(sum))}</b>
      </div>
      <ul className="legend">
        {legend.length === 0 && <li>Nothing added yet</li>}
        {legend.map((item) => (
          <li key={item.name}>
            <i style={{ background: item.color }} />
            <span>{item.name}</span>
            {dollars(Math.round(item.value))}
          </li>
        ))}
      </ul>
    </>
  )
}
