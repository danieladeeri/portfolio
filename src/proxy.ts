import { type NextRequest, NextResponse } from 'next/server'

/**
 * Gives unknown project and article addresses a real 404 status.
 *
 * Pages are streamed, and a streamed page has already answered "200 OK" by the
 * time it finds out the slug doesn't exist. So the slug is checked here, before
 * rendering, against the list of published slugs from the CMS.
 *
 * The list is kept in memory for a few minutes. If the CMS can't be reached the
 * request is let through and the page handles it (not-found content + noindex).
 */

type Collection = 'projects' | 'articles'

const CMS_URL = (process.env.CMS_URL || 'http://localhost:3001').replace(/\/$/, '')
const FRESH_FOR = 5 * 60_000 // reuse the list for five minutes
const RECHECK_AFTER = 15_000 // an unknown slug may have just been published: look again
const BACK_OFF = 30_000 // after a failed lookup, don't ask the CMS again for a while

const known: Partial<Record<Collection, { slugs: Set<string>; at: number }>> = {}
let pausedUntil = 0

const load = async (collection: Collection) => {
  const res = await fetch(`${CMS_URL}/api/${collection}?depth=0&limit=1000&select[slug]=true`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(2500),
  })
  if (!res.ok) throw new Error(`CMS answered ${res.status}`)
  const data = (await res.json()) as { docs: { slug: string }[] }
  const list = { slugs: new Set(data.docs.map((doc) => doc.slug)), at: Date.now() }
  known[collection] = list
  return list
}

const isPublished = async (collection: Collection, slug: string): Promise<boolean> => {
  let list = known[collection]
  if (list?.slugs.has(slug) && Date.now() - list.at < FRESH_FOR) return true
  if (Date.now() < pausedUntil) return list ? list.slugs.has(slug) : true
  try {
    if (!list || Date.now() - list.at > RECHECK_AFTER) list = await load(collection)
    return list.slugs.has(slug)
  } catch {
    pausedUntil = Date.now() + BACK_OFF
    return true
  }
}

export async function proxy(request: NextRequest) {
  const [, collection, rawSlug] = request.nextUrl.pathname.split('/')
  if (collection !== 'projects' && collection !== 'articles') return NextResponse.next()

  let slug: string
  try {
    slug = decodeURIComponent(rawSlug)
  } catch {
    slug = ''
  }
  if (slug && (await isPublished(collection, slug))) return NextResponse.next()

  // Show the not-found page. The status is set here because some hosts serve
  // that page as a plain file, which would otherwise answer "200 OK".
  return NextResponse.rewrite(new URL('/404', request.url), { status: 404 })
}

export const config = { matcher: ['/projects/:slug', '/articles/:slug'] }
