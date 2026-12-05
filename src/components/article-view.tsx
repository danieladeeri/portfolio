import Image from 'next/image'

import { BackLink } from '@/components/buttons'
import { CmsImage } from '@/components/cms-image'
import { Embed } from '@/components/embed'
import { RevealOnScroll } from '@/components/reveal-on-scroll'
import { RichText } from '@/components/rich-text'
import { longDate, shortDate } from '@/lib/format'
import { site } from '@/lib/site'
import type { Article } from '@/lib/types'

/**
 * The one template every article uses, top to bottom:
 * back link → title → author and date → excerpt → cover (image or video) → body.
 *
 * The cover and each block of the body are marked `data-reveal` and fade in on scroll.
 */
export function ArticleView({ article }: { article: Article }) {
  return (
    <RevealOnScroll as="article" className="column pt-[60px] md:pt-[110px]">
      <div className="text-inset-read">
        <BackLink href="/articles">Back to articles</BackLink>

        <header className="mt-[30px] md:mt-10">
          <h1 className="t-50 text-balance md:!leading-none">{article.title}</h1>
          <div className="mt-[26px] flex items-center gap-2.5 border-b border-line pb-[30px] md:mt-[30px]">
            <Image src="/img/avatar.jpg" alt="" width={28} height={28} className="rounded-full" />
            <span className="t-15">{site.name}</span>
            <time dateTime={article.publishedAt} className="t-14 ml-3 text-muted">
              <span className="md:hidden">{shortDate(article.publishedAt)}</span>
              <span className="max-md:hidden">{longDate(article.publishedAt)}</span>
            </time>
          </div>
          <p className="t-26 mt-[30px]">{article.excerpt}</p>
        </header>
      </div>

      {article.coverVideoUrl ? (
        <div className="mx-2.5 mt-10 overflow-hidden rounded-[30px] md:mx-0 md:mt-[80px]" data-reveal="">
          <Embed url={article.coverVideoUrl} title={article.title} />
        </div>
      ) : article.cover?.url ? (
        <figure className="mx-2.5 mt-10 overflow-hidden rounded-[30px] bg-surface md:mx-0 md:mt-[80px]" data-reveal="">
          <CmsImage
            media={article.cover}
            alt={article.cover.alt || article.title}
            sizes="(min-width: 40rem) 550px, 100vw"
            className="h-auto w-full"
            priority
          />
        </figure>
      ) : null}

      <RichText value={article.body} variant="article" headingIds reveal className="text-inset-read mt-10 md:mt-[80px]" />
    </RevealOnScroll>
  )
}
