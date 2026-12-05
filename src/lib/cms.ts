import { cacheLife, cacheTag } from 'next/cache'

import type { Article, ArticleSummary, EducationItem, Project, ProjectSummary, Testimonial } from './types'

/**
 * Data layer: every read from the CMS goes through here.
 *
 * Results are cached and tagged. When something is published in the CMS it
 * calls /api/revalidate with the matching tags, so pages refresh within
 * seconds without a redeploy. The hourly lifetime is only a safety net.
 */

const CMS_URL = (process.env.CMS_URL || 'http://localhost:3001').replace(/\/$/, '')

type Query = Record<string, string | number | boolean>
type List<T> = { docs: T[]; totalDocs: number }

/** Media URLs can come back relative to the CMS; make them absolute. */
const absolutize = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(absolutize) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = key === 'url' && typeof v === 'string' && v.startsWith('/') ? `${CMS_URL}${v}` : absolutize(v)
    }
    return out as T
  }
  return value
}

async function cmsFetch<T>(path: string, query: Query = {}, previewSecret?: string): Promise<T> {
  const url = new URL(`${CMS_URL}/api/${path}`)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
  const res = await fetch(url, previewSecret ? { headers: { 'x-preview-secret': previewSecret }, cache: 'no-store' } : undefined)
  if (!res.ok) throw new Error(`CMS request failed (${res.status}) for ${path}`)
  return absolutize((await res.json()) as T)
}

const select = (fields: string[]): Query => Object.fromEntries(fields.map((f) => [`select[${f}]`, true]))

const PROJECT_CARD_FIELDS = ['title', 'slug', 'tagline', 'cover', 'logo', 'logoBackground', 'updatedAt']
const ARTICLE_ROW_FIELDS = ['title', 'slug', 'excerpt', 'thumbnail', 'publishedAt', 'updatedAt']

export async function getProjects(): Promise<ProjectSummary[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('projects')
  const data = await cmsFetch<List<ProjectSummary>>('projects', {
    depth: 1,
    limit: 100,
    sort: 'order',
    ...select(PROJECT_CARD_FIELDS),
  })
  return data.docs
}

export async function getProject(slug: string): Promise<Project | null> {
  'use cache'
  cacheLife('hours')
  cacheTag('projects', `projects:${slug}`)
  const data = await cmsFetch<List<Project>>('projects', { depth: 2, limit: 1, 'where[slug][equals]': slug })
  return data.docs[0] ?? null
}

export async function getArticles(): Promise<ArticleSummary[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('articles')
  const data = await cmsFetch<List<ArticleSummary>>('articles', {
    depth: 1,
    limit: 500,
    sort: '-publishedAt',
    ...select(ARTICLE_ROW_FIELDS),
  })
  return data.docs
}

export async function getArticle(slug: string): Promise<Article | null> {
  'use cache'
  cacheLife('hours')
  cacheTag('articles', `articles:${slug}`)
  const data = await cmsFetch<List<Article>>('articles', { depth: 2, limit: 1, 'where[slug][equals]': slug })
  return data.docs[0] ?? null
}

export async function getTestimonials(): Promise<Testimonial[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('testimonials')
  const data = await cmsFetch<List<Testimonial>>('testimonials', { depth: 1, limit: 20, sort: 'order' })
  return data.docs
}

export async function getEducation(): Promise<EducationItem[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('education')
  const data = await cmsFetch<List<EducationItem>>('education', { depth: 0, limit: 50, sort: 'order' })
  return data.docs
}

/** Uncached read that includes drafts. Only used by the /preview route. */
export async function getPreviewDocument<T extends Project | Article>(
  collection: 'projects' | 'articles',
  slug: string,
  secret: string,
): Promise<T | null> {
  const data = await cmsFetch<List<T>>(
    collection,
    { depth: 2, limit: 1, draft: true, 'where[slug][equals]': slug },
    secret,
  )
  return data.docs[0] ?? null
}
