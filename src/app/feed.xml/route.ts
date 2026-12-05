import { getArticles } from '@/lib/cms'
import { absoluteUrl } from '@/lib/seo'
import { copy, site } from '@/lib/site'

const esc = (value: string) =>
  value.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] as string)

/** RSS feed of the articles, for feed readers and syndication. */
export async function GET() {
  const articles = await getArticles()
  const items = articles
    .map((article) => {
      const url = absoluteUrl(`/articles/${article.slug}`)
      return `    <item>
      <title>${esc(article.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>
      <description>${esc(article.excerpt)}</description>
      <dc:creator>${esc(site.name)}</dc:creator>
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Articles by ${esc(site.name)}</title>
    <link>${absoluteUrl('/articles')}</link>
    <description>${esc(copy.articlesIntro)}</description>
    <language>en</language>
    <atom:link href="${absoluteUrl('/feed.xml')}" rel="self" type="application/rss+xml" />
${articles[0] ? `    <lastBuildDate>${new Date(articles[0].publishedAt).toUTCString()}</lastBuildDate>\n` : ''}${items}
  </channel>
</rss>
`
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
