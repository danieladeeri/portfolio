import { cacheLife } from 'next/cache'

/**
 * GitHub contribution counts, read from the public contribution calendar on
 * the GitHub profile (the same squares shown there), so no access key is
 * needed. Private work counts only if "Include private contributions" is on
 * in the GitHub profile settings.
 */

export const GITHUB_USER = 'danieladeeri'

/** One day of the calendar. `date` is YYYY-MM-DD, as GitHub gives it. */
export type ContributionDay = { date: string; count: number }

async function fetchCalendar(): Promise<ContributionDay[]> {
  'use cache'
  cacheLife('hours') // refreshed about once an hour
  const res = await fetch(`https://github.com/users/${GITHUB_USER}/contributions`, {
    headers: { 'user-agent': 'portfolio-site' },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  const html = await res.text()

  // each square: <td … data-date="2026-12-05" id="contribution-day-component-6-52" …>
  const dates = new Map<string, string>()
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1]
    const id = /\bid="([^"]+)"/.exec(tag)?.[1]
    if (date && id) dates.set(id, date)
  }
  // …and its label: <tool-tip for="contribution-day-component-6-52">44 contributions on December 5th.</tool-tip>
  const counts = new Map<string, number>()
  for (const [, id, text] of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = /^\s*([\d,]+)\s+contributions?\b/.exec(text)?.[1]
    counts.set(id, n ? Number(n.replace(/,/g, '')) : 0)
  }

  const days = [...dates].map(([id, date]) => ({ date, count: counts.get(id) ?? 0 }))
  days.sort((a, b) => a.date.localeCompare(b.date))
  if (days.length < 300) throw new Error('GitHub calendar not recognised')
  return days
}

/** The last year of contributions, oldest first, or null if GitHub can't be read right now. */
export async function getContributions(): Promise<ContributionDay[] | null> {
  try {
    return await fetchCalendar()
  } catch (err) {
    console.error('GitHub contributions unavailable:', (err as Error).message)
    return null
  }
}
