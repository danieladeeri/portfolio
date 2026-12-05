import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { ArticleView } from '@/components/article-view'
import { ProjectView } from '@/components/project-view'
import { RefreshOnSave } from '@/components/refresh-on-save'
import { getPreviewDocument } from '@/lib/cms'
import type { Article, Project } from '@/lib/types'

type Props = PageProps<'/preview/[collection]/[slug]'>

export const metadata: Metadata = {
  title: 'Preview',
  robots: { index: false, follow: false, nocache: true },
}

/**
 * Draft preview, opened from the CMS ("Preview" button and the live-preview
 * pane). Never cached, never indexed, and only rendered with the shared secret.
 */
async function Preview({ params, searchParams }: Props) {
  const [{ collection, slug }, query] = await Promise.all([params, searchParams])
  const expected = process.env.PREVIEW_SECRET
  const secret = typeof query.secret === 'string' ? query.secret : ''
  if (!expected || secret !== expected) notFound()

  const cmsOrigin = new URL(process.env.CMS_URL || 'http://localhost:3001').origin
  const banner = (
    <p className="t-13 fixed bottom-4 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-dark px-4 py-2 text-white shadow-nav">
      Draft preview: not visible to the public
    </p>
  )

  if (collection === 'projects') {
    const project = await getPreviewDocument<Project>('projects', slug, secret)
    if (!project) notFound()
    return (
      <>
        <ProjectView project={project} />
        {banner}
        <RefreshOnSave cmsOrigin={cmsOrigin} />
      </>
    )
  }
  if (collection === 'articles') {
    const article = await getPreviewDocument<Article>('articles', slug, secret)
    if (!article) notFound()
    return (
      <>
        <ArticleView article={article} />
        {banner}
        <RefreshOnSave cmsOrigin={cmsOrigin} />
      </>
    )
  }
  notFound()
}

export default function PreviewPage(props: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <Preview {...props} />
    </Suspense>
  )
}
