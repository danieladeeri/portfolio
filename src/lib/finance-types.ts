export type Kind = 'income' | 'expense'

/** One row. Anything not filled in yet is null and stays empty on the page. */
export type Entry = {
  id: number
  kind: Kind
  source: string | null
  amount: number | null
  tag: string | null
  /** "2027-01-31" */
  date: string | null
  year: number
  month: number
  subscription: number | null
}

export type Subscription = { id: number; name: string; amount: number; day: number; active: boolean }

export type Finance = { entries: Entry[]; subscriptions: Subscription[] }

export type EntryField = 'source' | 'amount' | 'tag' | 'date'
export type NewEntry = Omit<Entry, 'id'>
export type SubscriptionInput = Omit<Subscription, 'id'> & { id?: number }

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const TAGS: Record<Kind, string[]> = {
  income: ['Salary', 'Bonus', 'Freelance', 'Dividends', 'Interest', 'Side Hustle'],
  expense: ['Rent/Mortgage', 'Utilities', 'Groceries', 'Dining Out', 'Healthcare', 'Transportation', 'Insurance', 'Entertainment', 'Retail', 'Gift', 'Tithe', 'Subscriptions', 'Travel', 'Banzaar'],
}
