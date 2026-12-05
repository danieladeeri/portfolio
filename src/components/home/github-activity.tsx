'use client'

import { useMemo, useState } from 'react'

import { Icon } from '@/components/icon'
import type { ContributionDay } from '@/lib/github'

const RANGES = [
  { key: '1d', label: '1D', days: 1, phrase: 'today' },
  { key: '7d', label: '7D', days: 7, phrase: 'in the last 7 days' },
  { key: '1m', label: '1M', days: 30, phrase: 'in the last month' },
  { key: '3m', label: '3M', days: 91, phrase: 'in the last 3 months' },
  { key: '6m', label: '6M', days: 182, phrase: 'in the last 6 months' },
  { key: '1y', label: '1Y', days: 365, phrase: 'in the last year' },
] as const
type RangeKey = (typeof RANGES)[number]['key']

// GitHub's dates are calendar days; read and print them in UTC so they never shift a day.
const toDate = (date: string) => new Date(`${date}T00:00:00Z`)
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(toDate(date))
const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`
const describe = (day: ContributionDay) =>
  `${plural(day.count, 'contribution')} on ${format(day.date, { weekday: 'short', month: 'short', day: 'numeric' })}`

const sum = (list: ContributionDay[]) => list.reduce((total, day) => total + day.count, 0)

/** Colour step 0–4 for a day, relative to the busiest day on show (as GitHub does). */
const level = (count: number, max: number) => (count === 0 || max === 0 ? 0 : Math.max(1, Math.ceil((count / max) * 4)))

/** Days in a row with contributions, counting back from today (or from yesterday if today is still empty). */
function currentStreak(days: ContributionDay[]) {
  let i = days.length - 1
  if (i >= 0 && days[i].count === 0) i--
  let streak = 0
  while (i >= 0 && days[i].count > 0) {
    streak++
    i--
  }
  return streak
}

/** Live GitHub contributions under the hero badge, filterable by period. */
export function GithubActivity({ days, user }: { days: ContributionDay[]; user: string }) {
  const [rangeKey, setRangeKey] = useState<RangeKey>('1y')
  const [hovered, setHovered] = useState<string | null>(null)
  const range = RANGES.find((r) => r.key === rangeKey)!

  const shown = useMemo(() => days.slice(-range.days), [days, range.days])
  const total = sum(shown)
  const best = shown.reduce<ContributionDay | null>((top, day) => (day.count > (top?.count ?? 0) ? day : top), null)
  const active = shown.filter((day) => day.count > 0).length
  const streak = currentStreak(days)

  const first = shown[0]
  const last = shown[shown.length - 1]
  const span =
    shown.length === 1
      ? format(last.date, { weekday: 'long', month: 'long', day: 'numeric' })
      : `${format(first.date, { month: 'short', day: 'numeric', year: first.date.slice(0, 4) === last.date.slice(0, 4) ? undefined : 'numeric' })} – ${format(last.date, { month: 'short', day: 'numeric', year: 'numeric' })}`

  const pick = (key: RangeKey) => {
    setRangeKey(key)
    setHovered(null)
  }

  return (
    <section className="column mt-2.5" aria-labelledby="github-title">
      <div className="badge p-[6px] md:p-[9px]">
        <div className="rounded-inner bg-card px-[22px] pb-[26px] pt-[24px] shadow-card md:px-[40px] md:pb-[34px] md:pt-[32px]">
          <header className="flex items-center justify-between gap-4">
            <h2 id="github-title" className="t-16 flex items-center gap-2.5">
              <Icon name="github" size={18} />
              GitHub activity
            </h2>
            <a
              href={`https://github.com/${user}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link t-14 text-muted"
            >
              <span>@{user}</span>
              <Icon name="arrowUpRight" size={10} />
            </a>
          </header>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
            <p className="flex items-end gap-3" aria-live="polite">
              <span className="t-stat">{total.toLocaleString('en-US')}</span>
              <span className="t-14 pb-0.5 text-muted">
                <span className="block">{total === 1 ? 'contribution' : 'contributions'}</span>
                <span className="block">{range.phrase}</span>
              </span>
            </p>
            <div className="gh-ranges" role="group" aria-label="Period">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className="gh-range t-13"
                  aria-pressed={r.key === rangeKey}
                  aria-label={`Show ${r.phrase === 'today' ? 'today' : r.phrase.replace('in the ', '')}`}
                  onClick={() => pick(r.key)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="t-13 mt-6 flex min-h-4 items-center justify-between gap-4 text-muted">
            <p>{hovered ?? span}</p>
            {range.days > 100 ? <Legend /> : null}
          </div>

          <div className="mt-3" onPointerLeave={() => setHovered(null)}>
            {range.key === '1d' ? (
              <Today days={days} />
            ) : range.days <= 30 ? (
              <Bars bars={daily(shown)} onHover={setHovered} everyLabel={range.days === 7} />
            ) : range.days <= 100 ? (
              <Bars bars={weekly(shown)} onHover={setHovered} />
            ) : (
              <Heatmap days={shown} onHover={setHovered} />
            )}
          </div>

          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5">
            {range.key === '1d' ? (
              <>
                <Stat label="Last 7 days" value={sum(days.slice(-7)).toLocaleString('en-US')} />
                <Stat label="Last 30 days" value={sum(days.slice(-30)).toLocaleString('en-US')} />
              </>
            ) : (
              <>
                <Stat label="Active days" value={`${active} of ${shown.length}`} />
                <Stat
                  label="Best day"
                  value={best ? `${best.count} · ${format(best.date, { month: 'short', day: 'numeric' })}` : 'None yet'}
                />
              </>
            )}
            <Stat label="Current streak" value={plural(streak, 'day')} />
          </dl>
        </div>
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="t-13 text-muted">{label}</dt>
      <dd className="t-16 mt-1.5 truncate">{value}</dd>
    </div>
  )
}

type Bar = { key: string; count: number; title: string; label: string }

/** One bar per day (7 days, a month). */
const daily = (days: ContributionDay[]): Bar[] =>
  days.map((day) => ({ key: day.date, count: day.count, title: describe(day), label: '' }))

/** One bar per week, the last one ending today (3 months). */
function weekly(days: ContributionDay[]): Bar[] {
  const bars: Bar[] = []
  for (let end = days.length; end > 0; end -= 7) {
    const week = days.slice(Math.max(0, end - 7), end)
    const from = format(week[0].date, { month: 'short', day: 'numeric' })
    const to = format(week[week.length - 1].date, { month: 'short', day: 'numeric' })
    const count = sum(week)
    bars.unshift({ key: week[0].date, count, title: `${plural(count, 'contribution')}, ${from} – ${to}`, label: from })
  }
  return bars
}

function Bars({ bars, onHover, everyLabel = false }: { bars: Bar[]; onHover: (text: string) => void; everyLabel?: boolean }) {
  const max = Math.max(0, ...bars.map((bar) => bar.count))
  const last = bars.length - 1
  const tick = (bar: Bar) => bar.label || format(bar.key, { month: 'short', day: 'numeric' })
  return (
    <div role="img" aria-label={bars.map((bar) => bar.title).join('; ')}>
      <div className="flex h-[120px] items-end gap-[3px] md:gap-1">
        {bars.map((bar) => (
          <span
            key={bar.key}
            className="gh-bar"
            data-empty={bar.count === 0 || undefined}
            style={{ height: bar.count ? `${Math.max(6, (bar.count / max) * 100)}%` : undefined }}
            onPointerEnter={() => onHover(bar.title)}
            onPointerDown={() => onHover(bar.title)}
          />
        ))}
      </div>
      <div className="t-13 mt-2.5 flex gap-[3px] text-muted md:gap-1" aria-hidden>
        {everyLabel
          ? bars.map((bar) => (
              <span key={bar.key} className="flex-1 text-center">
                {format(bar.key, { weekday: 'short' })}
              </span>
            ))
          : [0, Math.floor(last / 2), last].map((i, n) => (
              <span key={i} className={`flex-1 ${['text-left', 'text-center', 'text-right'][n]}`}>
                {tick(bars[i])}
              </span>
            ))}
      </div>
    </div>
  )
}

/** Three months to a year: GitHub's squares, a column per week, Sunday at the top. */
function Heatmap({ days, onHover }: { days: ContributionDay[]; onHover: (text: string) => void }) {
  const max = Math.max(0, ...days.map((day) => day.count))
  const lead = toDate(days[0].date).getUTCDay()
  const columns = Math.ceil((lead + days.length) / 7)
  const template = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }

  // A month name under the week it starts in. The part-month at the start only
  // gets one if there is room before the next name; on phones a full year shows
  // every other month.
  const starts = days.flatMap((day, i) =>
    i === 0 || day.date.endsWith('-01') ? [{ column: Math.floor((lead + i) / 7), name: format(day.date, { month: 'short' }) }] : [],
  )
  if (starts.length > 1 && starts[1].column - starts[0].column < 4) starts.shift()
  const months = starts.map((m, i) => ({ ...m, phoneHidden: columns > 40 && i % 2 === 1 }))

  return (
    <div role="img" aria-label={`Contribution squares, ${plural(days.reduce((s, d) => s + d.count, 0), 'contribution')} over ${days.length} days`}>
      <div className="gh-grid" style={template}>
        {Array.from({ length: lead }, (_, i) => (
          <span key={`pad-${i}`} />
        ))}
        {days.map((day) => (
          <span
            key={day.date}
            className="gh-cell"
            data-level={level(day.count, max)}
            onPointerEnter={() => onHover(describe(day))}
            onPointerDown={() => onHover(describe(day))}
          />
        ))}
      </div>
      <div className="mt-2.5">
        <div className="gh-grid-labels t-13 text-muted" style={template} aria-hidden>
          {months.map((m) => (
            <span
              key={`${m.column}-${m.name}`}
              className={`whitespace-nowrap ${m.phoneHidden ? 'max-md:hidden' : ''}`}
              // a name in the last weeks ends at the right edge instead of running past it
              style={
                m.column > columns - 4
                  ? { gridColumn: `${m.column + 1} / -1`, gridRowStart: 1, justifySelf: 'end' }
                  : { gridColumnStart: m.column + 1, gridRowStart: 1 }
              }
            >
              {m.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function Legend() {
  return (
    <span className="flex shrink-0 items-center gap-1.5 max-md:hidden" aria-hidden>
      Less
      {[0, 1, 2, 3, 4].map((l) => (
        <span key={l} className="gh-cell size-2.5" data-level={l} />
      ))}
      More
    </span>
  )
}

/** One day: today next to yesterday and the recent daily average. */
function Today({ days }: { days: ContributionDay[] }) {
  const today = days[days.length - 1]
  const yesterday = days[days.length - 2]
  const recent = days.slice(-30)
  const average = recent.reduce((sum, day) => sum + day.count, 0) / recent.length
  const rows = [
    { label: 'Today', value: today.count, text: String(today.count) },
    { label: 'Yesterday', value: yesterday?.count ?? 0, text: String(yesterday?.count ?? 0) },
    { label: 'Daily average, last 30 days', value: average, text: average.toFixed(1) },
  ]
  const top = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="t-13 flex justify-between text-muted">
            <span>{row.label}</span>
            <span className="text-ink">{row.text}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
            <div className="gh-meter h-full rounded-full" style={{ width: `${(row.value / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
