import type { MetadataRoute } from 'next'

import { getArticles, getProjects } from '@/lib/cms'
import { absoluteUrl, projectImage } from '@/lib/seo'

const latest = (dates: string[]): Date | undefined =>
  dates.length ? new Date(dates.reduce((a, b) => (a > b ? a : b))) : undefined

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, articles] = await Promise.all([getProjects(), getArticles()])
  const projectsChanged = latest(projects.map((p) => p.updatedAt))
  const articlesChanged = latest(articles.map((a) => a.updatedAt))
  const siteChanged = latest([projectsChanged, articlesChanged].filter(Boolean).map((d) => (d as Date).toISOString()))

  return [
    { url: absoluteUrl('/'), lastModified: siteChanged, changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/projects'), lastModified: projectsChanged, changeFrequency: 'monthly', priority: 0.9 },
    { url: absoluteUrl('/articles'), lastModified: articlesChanged, changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/about'), changeFrequency: 'monthly', priority: 0.8 },
    { url: absoluteUrl('/contact'), changeFrequency: 'yearly', priority: 0.5 },
    ...projects.map((project) => ({
      url: absoluteUrl(`/projects/${project.slug}`),
      lastModified: new Date(project.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
      images: [projectImage(project.slug, project.cover)].filter((url) => url !== undefined),
    })),
    ...articles.map((article) => ({
      url: absoluteUrl(`/articles/${article.slug}`),
      lastModified: new Date(article.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
      images: article.thumbnail?.url ? [article.thumbnail.url] : [],
    })),
  ]
}
