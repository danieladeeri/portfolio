import { absoluteUrl } from './seo'
import { SITE_URL } from './site'

/** Public by design: IndexNow checks that the same key is served at /<key>.txt. */
const KEY = 'bd9e84cba58c9e0f41881a10d8597936'

/** The pages that show a piece of content, from the tags the CMS sends when it changes. */
export const pagesForTags = (tags: string[]): string[] => {
  const paths = new Set<string>()
  for (const tag of tags) {
    const [collection, slug] = tag.split(':')
    paths.add('/')
    if (collection !== 'projects' && collection !== 'articles') continue
    paths.add(`/${collection}`)
    if (slug) paths.add(`/${collection}/${slug}`)
  }
  return [...paths].map(absoluteUrl)
}

/**
 * Tells Bing and the other IndexNow search engines that pages changed, so they
 * don't wait for the next crawl. Bing's index also feeds AI assistants such as
 * Copilot. Google doesn't take part. Failures never affect publishing.
 */
export const pingIndexNow = async (urls: string[]): Promise<void> => {
  if (process.env.VERCEL_ENV !== 'production' || !urls.length) return
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(SITE_URL).host,
        key: KEY,
        keyLocation: absoluteUrl(`/${KEY}.txt`),
        urlList: urls,
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) console.warn(`IndexNow answered ${res.status}`)
  } catch (err) {
    console.warn(`IndexNow failed: ${(err as Error).message}`)
  }
}
