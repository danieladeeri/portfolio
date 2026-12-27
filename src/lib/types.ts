/** Shapes of the documents returned by the CMS REST API (only what the site uses). */

export type Media = {
  id: number | string
  url: string
  alt?: string | null
  filename?: string | null
  mimeType?: string | null
  filesize?: number | null
  width?: number | null
  height?: number | null
}

export type LexicalNode = {
  type: string
  version?: number
  children?: LexicalNode[]
  text?: string
  format?: number | string
  tag?: string
  listType?: 'bullet' | 'number' | 'check'
  fields?: Record<string, unknown> | null
  value?: Media | number | string | null
  headerState?: number
  [key: string]: unknown
}

export type RichTextValue = { root: LexicalNode } | null | undefined

export type GalleryImage = { id?: string; image: Media | null; size: 'full' | 'half' }

export type SectionBlock =
  | { id?: string; blockType: 'richText'; content: RichTextValue }
  | { id?: string; blockType: 'gallery'; images: GalleryImage[] }
  | { id?: string; blockType: 'video'; video: Media | null; aspectRatio?: string | null; controls?: boolean | null }
  | { id?: string; blockType: 'embed'; url: string; aspectRatio?: string | null }
  | { id?: string; blockType: 'interactive'; demo: string; caption?: string | null }

export type SeoMeta = { title?: string | null; description?: string | null; image?: Media | null }

export type ProjectSummary = {
  id: number | string
  title: string
  slug: string
  tagline: string
  cover: Media | null
  logo?: Media | null
  logoBackground?: string | null
  updatedAt: string
}

export type Project = ProjectSummary & {
  /** Wide artwork for the top of the project page. */
  hero?: Media | null
  client: string
  category: string
  role?: string | null
  date: string
  websiteUrl?: string | null
  summary: RichTextValue
  links?: { id?: string; label: string; url: string }[] | null
  showcase?: GalleryImage[] | null
  overview?: { id?: string; heading: string; body: RichTextValue }[] | null
  sections?: { id?: string; title: string; anchor?: string | null; content: SectionBlock[] }[] | null
  meta?: SeoMeta | null
  createdAt: string
}

export type ArticleSummary = {
  id: number | string
  title: string
  slug: string
  excerpt: string
  thumbnail: Media | null
  publishedAt: string
  updatedAt: string
}

export type Article = ArticleSummary & {
  cover?: Media | null
  coverVideoUrl?: string | null
  body: RichTextValue
  meta?: SeoMeta | null
}

export type Testimonial = {
  id: number | string
  quote: string
  name: string
  role: string
  rating?: number | null
  photo: Media | null
}

export type EducationItem = { id: number | string; title: string; institution: string; year: number }
