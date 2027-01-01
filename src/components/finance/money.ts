import { MONTHS } from '@/lib/finance-types'

/** $1,234 or $1,234.50 */
export const dollars = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

/** Adds amounts to the cent; rows without one count as nothing. */
export const total = (rows: { amount: number | null }[]) => Math.round(rows.reduce((t, r) => t + (r.amount ?? 0), 0) * 100) / 100

/** "2027-01-04" → "Jan 4" */
export const day = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]?.slice(0, 3)} ${Number(date.slice(8))}`

/** Reads "1,200.50" or "$20"; null when it isn't a number. */
export const readAmount = (text: string): number | null => {
  const plain = text.replace(/[$,\s]/g, '')
  const value = Number(plain)
  return plain && Number.isFinite(value) ? Math.round(value * 100) / 100 : null
}
