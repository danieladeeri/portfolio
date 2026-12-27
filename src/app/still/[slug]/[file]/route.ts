import { cacheLife, cacheTag } from 'next/cache'
import sharp from 'sharp'

import { getProject, getProjects } from '@/lib/cms'
import { isAnimated, stillPath } from '@/lib/still'

type Context = RouteContext<'/still/[slug]/[file]'>

/**
 * The first frame of a project's animated artwork, as a small still picture.
 *
 * The animations are several megabytes. Pages show this still straight away and
 * swap the animation in once everything else has loaded.
 */
async function firstFrame(slug: string, file: string): Promise<Uint8Array | null> {
  'use cache'
  cacheLife('max')
  cacheTag('projects', `projects:${slug}`)
  const project = await getProject(slug)
  // only artwork that belongs to a published project can be asked for
  const media = [project?.cover, project?.hero].find((item) => item && stillPath(slug, item) === `/still/${slug}/${file}`)
  if (!media) return null
  const res = await fetch(media.url)
  if (!res.ok) throw new Error(`Artwork answered ${res.status}`)
  // sharp reads only the first frame of an animation unless told otherwise
  return new Uint8Array(await sharp(Buffer.from(await res.arrayBuffer())).webp({ quality: 90 }).toBuffer())
}

export async function generateStaticParams() {
  const projects = await getProjects()
  const params: { slug: string; file: string }[] = []
  for (const { slug } of projects) {
    const project = await getProject(slug)
    for (const media of [project?.cover, project?.hero]) {
      if (media && isAnimated(media)) params.push({ slug, file: stillPath(slug, media).split('/').pop() as string })
    }
  }
  // the build needs at least one entry
  return params.length ? params : [{ slug: '__none__', file: '0.webp' }]
}

export async function GET(_request: Request, { params }: Context) {
  const { slug, file } = await params
  const body = await firstFrame(slug, file)
  if (!body) return new Response('Not found', { status: 404 })
  return new Response(body as BodyInit, {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' },
  })
}
