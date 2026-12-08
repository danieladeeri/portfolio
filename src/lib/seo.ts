import type { Metadata } from 'next'

import { toPlainText } from './lexical'
import { SITE_URL, site, socials } from './site'
import type { Article, Project } from './types'

export const absoluteUrl = (path = '/'): string => `${SITE_URL}${path === '/' ? '' : path}`

type PageMeta = {
  title: string
  description: string
  path: string
  image?: { url: string; width?: number | null; height?: number | null; alt?: string | null } | null
  type?: 'website' | 'article'
  publishedTime?: string
  modifiedTime?: string
  noIndex?: boolean
}

const DEFAULT_OG = { url: '/og-v2.jpg', width: 1200, height: 630, alt: site.title }

/**
 * CMS uploads can be many megabytes, which link previews often refuse to load.
 * Sending them through the image optimizer caps the width at 1200px.
 */
const shareImage = ({ url, width, height }: NonNullable<PageMeta['image']>) => {
  if (url.startsWith('/') || /\.(svg|gif)(\?|$)/i.test(url)) return { url, width: width ?? undefined, height: height ?? undefined }
  const scale = width && width > 1200 ? 1200 / width : 1
  return {
    url: `/_next/image?url=${encodeURIComponent(url)}&w=1200&q=75`,
    width: width ? Math.round(width * scale) : undefined,
    height: height ? Math.round(height * scale) : undefined,
  }
}

/** Title, description, canonical URL and social cards for one page. */
export const pageMetadata = ({
  title,
  description,
  path,
  image,
  type = 'website',
  publishedTime,
  modifiedTime,
  noIndex,
}: PageMeta): Metadata => {
  const og = image?.url ? { ...shareImage(image), alt: image.alt || title } : DEFAULT_OG
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    robots: noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      url: path,
      siteName: site.name,
      locale: 'en_US',
      type,
      images: [og],
      ...(type === 'article' ? { publishedTime, modifiedTime, authors: [site.name] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      creator: site.twitterHandle,
      images: [og.url],
    },
  }
}

// ---------- structured data (JSON-LD) ----------

const PERSON_ID = `${SITE_URL}/#person`
const WEBSITE_ID = `${SITE_URL}/#website`

export const personLd = () => ({
  '@type': 'Person',
  '@id': PERSON_ID,
  name: site.name,
  honorificSuffix: 'PMP',
  url: SITE_URL,
  image: absoluteUrl('/img/avatar.jpg'),
  jobTitle: 'Product Designer & Builder',
  description: site.description,
  email: `mailto:${site.email}`,
  sameAs: socials.map((s) => s.href),
  knowsAbout: [
    'Product design',
    'Web design',
    'Web development',
    'Brand identity',
    'Motion design',
    'Product management',
    'Project management',
    'AI training and evaluation',
  ],
})

export const websiteLd = () => ({
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: SITE_URL,
  name: site.name,
  description: site.description,
  inLanguage: 'en',
  publisher: { '@id': PERSON_ID },
})

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
})

export const articleLd = (article: Article) => {
  const words = toPlainText(article.body).split(/\s+/).filter(Boolean).length
  const image = article.meta?.image?.url || article.cover?.url || article.thumbnail?.url
  return {
    '@type': 'BlogPosting',
    '@id': `${absoluteUrl(`/articles/${article.slug}`)}#article`,
    mainEntityOfPage: absoluteUrl(`/articles/${article.slug}`),
    headline: article.title,
    description: article.meta?.description || article.excerpt,
    image: image ? [image] : undefined,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    wordCount: words || undefined,
    inLanguage: 'en',
    author: { '@id': PERSON_ID },
    publisher: { '@id': PERSON_ID },
    isPartOf: { '@id': WEBSITE_ID },
  }
}

export const projectLd = (project: Project) => ({
  '@type': 'CreativeWork',
  '@id': `${absoluteUrl(`/projects/${project.slug}`)}#project`,
  mainEntityOfPage: absoluteUrl(`/projects/${project.slug}`),
  name: project.title,
  headline: project.title,
  description: project.meta?.description || project.tagline,
  image: project.meta?.image?.url || project.cover?.url || undefined,
  dateCreated: project.date,
  dateModified: project.updatedAt,
  genre: project.category,
  sourceOrganization: project.client ? { '@type': 'Organization', name: project.client } : undefined,
  url: project.websiteUrl || undefined,
  creator: { '@id': PERSON_ID },
  isPartOf: { '@id': WEBSITE_ID },
})

export const graph = (...nodes: object[]) => ({ '@context': 'https://schema.org', '@graph': nodes })
