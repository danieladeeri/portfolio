import type { Metadata } from 'next'

import { ArticleList } from '@/components/article-list'
import { JsonLd } from '@/components/json-ld'
import { Newsletter } from '@/components/newsletter'
import { getArticles } from '@/lib/cms'
import { toRows } from '@/lib/rows'
import { absoluteUrl, breadcrumbLd, graph, pageMetadata } from '@/lib/seo'
import { copy } from '@/lib/site'

export const metadata: Metadata = pageMetadata({
  title: 'Articles on AI, design and technology | Daniel Adeeri',
  description: copy.articlesIntro,
  path: '/articles',
})

export default async function ArticlesPage() {
  const articles = await getArticles()

  return (
    <>
      <section className="column pt-[60px] md:pt-[110px]" aria-labelledby="articles-page-title">
        <div className="text-center">
          <h1 id="articles-page-title" className="t-50">
            Articles
          </h1>
          <p className="t-17 mx-auto mt-[18px] max-w-[333px] text-balance text-muted md:mt-6 md:max-w-[495px]">{copy.articlesIntro}</p>
        </div>
        <div className="mt-10 md:mt-[50px]">
          <ArticleList articles={toRows(articles)} pageSize={12} phonePageSize={10} />
        </div>
      </section>
      <Newsletter />
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Articles', path: '/articles' },
          ]),
          {
            '@type': 'Blog',
            '@id': `${absoluteUrl('/articles')}#blog`,
            url: absoluteUrl('/articles'),
            name: 'Articles by Daniel Adeeri',
            description: copy.articlesIntro,
            blogPost: articles.map((article) => ({
              '@type': 'BlogPosting',
              headline: article.title,
              url: absoluteUrl(`/articles/${article.slug}`),
              datePublished: article.publishedAt,
            })),
          },
        )}
      />
    </>
  )
}
