import { ArticleList, type ArticleRowData } from '@/components/article-list'
import { ArrowLink } from '@/components/buttons'
import { copy } from '@/lib/site'

type Props = { rows: ArticleRowData[]; heading: string; intro?: boolean; className?: string }

/** A short list of articles with a "View all" link, used on the home and article pages. */
export function ArticlesBlock({ rows, heading, intro = true, className = 'mt-[65px] md:mt-[100px]' }: Props) {
  if (!rows.length) return null
  return (
    <section className={`column ${className}`} aria-labelledby="articles-title">
      <div className="text-center">
        <h2 id="articles-title" className="t-50">
          {heading}
        </h2>
        {intro ? <p className="t-17 mx-auto mt-2.5 max-w-[495px] text-balance text-muted">{copy.articlesIntro}</p> : null}
      </div>
      <div className="mt-[50px]">
        <ArticleList articles={rows} footer={<ArrowLink href="/articles">View all</ArrowLink>} />
      </div>
    </section>
  )
}
