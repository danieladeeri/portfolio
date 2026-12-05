import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ArticleView } from '@/components/article-view'
import { ArticlesBlock } from '@/components/home/articles-block'
import { JsonLd } from '@/components/json-ld'
import { Newsletter } from '@/components/newsletter'
import { getArticle, getArticles } from '@/lib/cms'
import { toRows } from '@/lib/rows'
import { articleLd, breadcrumbLd, graph, pageMetadata } from '@/lib/seo'

type Props = PageProps<'/articles/[slug]'>

// The page needs its content before it can show anything useful, so it renders
// in one piece rather than behind a loading placeholder. Published pages are
// prebuilt, so this costs nothing. Unknown slugs are turned away in src/proxy.ts.
export const instant = false

// Every published article is built ahead of time; new ones are built on first visit.
export async function generateStaticParams() {
  const articles = await getArticles()
  // The build needs at least one entry; with nothing published this placeholder just renders "not found".
  if (!articles.length) return [{ slug: '__none__' }]
  return articles.map((article) => ({ slug: article.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = await getArticle(slug)
  if (!article) return { title: 'Article not found', robots: { index: false } }
  return pageMetadata({
    title: article.meta?.title || `${article.title} - Articles by Daniel Adeeri`,
    description: article.meta?.description || article.excerpt,
    path: `/articles/${article.slug}`,
    image: article.meta?.image || article.cover || article.thumbnail,
    type: 'article',
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
  })
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params
  const [article, all] = await Promise.all([getArticle(slug), getArticles()])
  if (!article) notFound()
  const more = all.filter((item) => item.slug !== article.slug).slice(0, 5)

  return (
    <>
      <ArticleView article={article} />
      <ArticlesBlock rows={toRows(more)} heading="More articles" intro={false} className="mt-[100px]" />
      <JsonLd
        data={graph(
          articleLd(article),
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Articles', path: '/articles' },
            { name: article.title, path: `/articles/${article.slug}` },
          ]),
        )}
      />
      <Newsletter />
    </>
  )
}
