import { timingSafeEqual } from 'node:crypto'

import { revalidateTag } from 'next/cache'
import { after } from 'next/server'

import { pagesForTags, pingIndexNow } from '@/lib/indexnow'

const ALLOWED = /^(projects|articles|testimonials|education)(:[a-z0-9-]{1,200})?$/

const matches = (given: string, expected: string): boolean => {
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Called by the CMS whenever content is published, changed or deleted.
 * Marks the matching cached data as out of date so the next visit gets
 * fresh pages. Requires the secret shared between the two apps.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET
  const given = request.headers.get('x-revalidate-secret') || ''
  if (!secret || !matches(given, secret)) {
    return Response.json({ revalidated: false, error: 'Unauthorized' }, { status: 401 })
  }

  let tags: unknown
  try {
    tags = ((await request.json()) as { tags?: unknown }).tags
  } catch {
    return Response.json({ revalidated: false, error: 'Invalid JSON body' }, { status: 400 })
  }
  const valid = Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string' && ALLOWED.test(tag)) : []
  if (!valid.length) return Response.json({ revalidated: false, error: 'No valid tags' }, { status: 400 })

  // expire: 0 → the very next visit waits for fresh content instead of seeing the old page once more
  for (const tag of valid) revalidateTag(tag, { expire: 0 })
  after(() => pingIndexNow(pagesForTags(valid)))
  return Response.json({ revalidated: true, tags: valid })
}
