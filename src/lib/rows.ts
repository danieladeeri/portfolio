import { shortDate } from './format'
import type { ArticleSummary } from './types'
import type { ArticleRowData } from '@/components/article-list'

/** Trims article summaries down to what a list row needs before sending them to the browser. */
export const toRows = (articles: ArticleSummary[]): ArticleRowData[] =>
  articles.map((article) => ({
    slug: article.slug,
    title: article.title,
    date: shortDate(article.publishedAt),
    dateTime: article.publishedAt,
    thumb: article.thumbnail?.url ?? null,
  }))
