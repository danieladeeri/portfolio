'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'

export type ArticleRowData = { slug: string; title: string; date: string; dateTime: string; thumb: string | null }

type Props = {
  articles: ArticleRowData[]
  /** How many rows to show before "Load more". Leave out to show them all. */
  pageSize?: number
  /** A smaller first page for phones. Defaults to pageSize. */
  phonePageSize?: number
  /** Rendered under the rows, e.g. a "View all" link. */
  footer?: ReactNode
}

/** The rounded list of articles. Every row is in the HTML; "Load more" only reveals them. */
export function ArticleList({ articles, pageSize, phonePageSize, footer }: Props) {
  const step = pageSize ?? articles.length
  const [extra, setExtra] = useState(0)
  const visible = step + extra
  const phoneVisible = Math.min(phonePageSize ?? step, step) + extra
  const hasMore = visible < articles.length
  const phoneHasMore = phoneVisible < articles.length

  const loadMore = (
    <button type="button" className="text-link t-14 cursor-pointer px-4 py-2" onClick={() => setExtra((count) => count + step)}>
      Load more
    </button>
  )
  const slot = 'flex min-h-[54px] items-center justify-center pb-1.5'

  return (
    <div className="row-list">
      <ul className="flex flex-col gap-1.5">
        {articles.map((article, index) => (
          <li key={article.slug} hidden={index >= visible} className={index >= phoneVisible ? 'max-md:hidden' : undefined}>
            <Link href={`/articles/${article.slug}`} className="article-row">
              {article.thumb ? (
                <Image src={article.thumb} alt="" width={54} height={54} className="article-row-thumb" sizes="54px" />
              ) : (
                <span className="article-row-thumb" aria-hidden />
              )}
              <span className="article-row-title t-16 min-w-0 flex-1">{article.title}</span>
              <time dateTime={article.dateTime} className="t-14 shrink-0 text-muted">
                {article.date}
              </time>
            </Link>
          </li>
        ))}
      </ul>
      {hasMore ? (
        <div className={slot}>{loadMore}</div>
      ) : (
        <>
          {/* phones start with a shorter list, so they may still have rows to reveal */}
          {phoneHasMore ? <div className={`${slot} md:hidden`}>{loadMore}</div> : null}
          <div className={phoneHasMore ? 'max-md:hidden' : undefined}>
            {footer ? <div className={slot}>{footer}</div> : <div className="h-1.5" />}
          </div>
        </>
      )}
    </div>
  )
}
