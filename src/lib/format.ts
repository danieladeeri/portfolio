const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const long = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** "Dec 1, 2026" */
export const shortDate = (iso: string): string => short.format(new Date(iso))
/** "December 1, 2026" */
export const longDate = (iso: string): string => long.format(new Date(iso))

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Turns "16/9" or "1110/833" into a safe CSS aspect-ratio value. */
export const safeAspect = (value: string | null | undefined, fallback = '16 / 9'): string => {
  const match = /^\s*(\d+(?:\.\d+)?)\s*[/:x]\s*(\d+(?:\.\d+)?)\s*$/.exec(value || '')
  if (!match) return fallback
  const w = Number(match[1])
  const h = Number(match[2])
  return w > 0 && h > 0 ? `${w} / ${h}` : fallback
}
