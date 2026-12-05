import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import { slugify } from '@/lib/format'
import { SITE_URL } from '@/lib/site'
import type { LexicalNode, Media, RichTextValue } from '@/lib/types'

import { AutoVideo } from './auto-video'
import { CmsImage } from './cms-image'
import { Embed } from './embed'

const FORMAT = { bold: 1, italic: 2, strikethrough: 4, underline: 8, code: 16, subscript: 32, superscript: 64 }

const plain = (node: LexicalNode): string =>
  node.type === 'text' ? (node.text ?? '') : (node.children ?? []).map(plain).join('')

function Text({ node }: { node: LexicalNode }) {
  const format = typeof node.format === 'number' ? node.format : 0
  let out: ReactNode = node.text
  if (format & FORMAT.code) out = <code>{out}</code>
  if (format & FORMAT.bold) out = <strong>{out}</strong>
  if (format & FORMAT.italic) out = <em>{out}</em>
  if (format & FORMAT.underline) out = <u>{out}</u>
  if (format & FORMAT.strikethrough) out = <s>{out}</s>
  if (format & FORMAT.subscript) out = <sub>{out}</sub>
  if (format & FORMAT.superscript) out = <sup>{out}</sup>
  return <>{out}</>
}

function LinkNode({ node, children }: { node: LexicalNode; children: ReactNode }) {
  const fields = (node.fields ?? {}) as {
    url?: string
    newTab?: boolean
    linkType?: string
    doc?: { relationTo?: string; value?: { slug?: string } | string | number }
  }
  let href = fields.url || ''
  if (fields.linkType === 'internal' && fields.doc && typeof fields.doc.value === 'object' && fields.doc.value?.slug) {
    href = `/${fields.doc.relationTo}/${fields.doc.value.slug}`
  }
  // links back to this site stay inside the app
  for (const origin of [SITE_URL, 'https://danieladeeri.com', 'https://www.danieladeeri.com']) {
    if (href.startsWith(origin)) href = href.slice(origin.length) || '/'
  }
  if (!href) return <>{children}</>
  if (href.startsWith('/') || href.startsWith('#')) return <Link href={href}>{children}</Link>
  const web = /^https?:/.test(href)
  return (
    <a href={href} target={web ? '_blank' : undefined} rel={web ? 'noopener noreferrer' : undefined}>
      {children}
    </a>
  )
}

type Mark = { 'data-reveal': '' } | undefined

function Upload({ media, mark }: { media: Media; mark: Mark }) {
  if (media.mimeType?.startsWith('video/')) {
    return (
      <figure {...mark}>
        <AutoVideo src={media.url} label={media.alt || undefined} controls />
      </figure>
    )
  }
  return (
    <figure {...mark}>
      <CmsImage media={media} sizes="(min-width: 40rem) 550px, 100vw" className="h-auto w-full" />
    </figure>
  )
}

type Options = { headingIds: boolean; used: Set<string>; reveal: boolean }

function renderNodes(nodes: LexicalNode[] | undefined, options: Options): ReactNode {
  return (nodes ?? []).map((node, index) => <Fragment key={index}>{renderNode(node, options)}</Fragment>)
}

/** `top` is set for the blocks directly under the root: those are what fade in on scroll. */
function renderNode(node: LexicalNode, options: Options, top = false): ReactNode {
  const children = () => renderNodes(node.children, options)
  const mark: Mark = top && options.reveal ? { 'data-reveal': '' } : undefined
  switch (node.type) {
    case 'text':
      return <Text node={node} />
    case 'linebreak':
      return <br />
    case 'paragraph':
      return node.children?.length ? <p {...mark}>{children()}</p> : null
    case 'heading': {
      const Tag = (['h2', 'h3', 'h4'].includes(node.tag ?? '') ? node.tag : 'h3') as 'h2' | 'h3' | 'h4'
      let id: string | undefined
      if (options.headingIds) {
        const base = slugify(plain(node)) || 'section'
        id = base
        for (let n = 2; options.used.has(id); n++) id = `${base}-${n}`
        options.used.add(id)
      }
      return (
        <Tag id={id} {...mark}>
          {children()}
        </Tag>
      )
    }
    case 'list': {
      const Tag = node.listType === 'number' ? 'ol' : 'ul'
      return <Tag {...mark}>{children()}</Tag>
    }
    case 'listitem':
      return <li>{children()}</li>
    case 'quote':
      return <blockquote {...mark}>{children()}</blockquote>
    case 'horizontalrule':
      return <hr {...mark} />
    case 'link':
    case 'autolink':
      return <LinkNode node={node}>{children()}</LinkNode>
    case 'upload':
      return node.value && typeof node.value === 'object' ? <Upload media={node.value} mark={mark} /> : null
    case 'block': {
      const fields = (node.fields ?? {}) as { blockType?: string; url?: string; aspectRatio?: string }
      if (fields.blockType === 'embed' && fields.url) {
        return (
          <figure {...mark}>
            <Embed url={fields.url} aspectRatio={fields.aspectRatio} title="Embedded video" />
          </figure>
        )
      }
      return null
    }
    case 'table':
      return (
        <div className="table-scroll" {...mark}>
          <table>
            <tbody>{children()}</tbody>
          </table>
        </div>
      )
    case 'tablerow':
      return <tr>{children()}</tr>
    case 'tablecell': {
      const Cell = node.headerState ? 'th' : 'td'
      // a cell holds paragraphs; one paragraph needs no wrapper
      const only = node.children?.length === 1 && node.children[0].type === 'paragraph' ? node.children[0].children : node.children
      return <Cell scope={node.headerState ? 'col' : undefined}>{renderNodes(only, options)}</Cell>
    }
    default:
      return node.children ? children() : null
  }
}

type Props = {
  value: RichTextValue
  variant: 'article' | 'project'
  className?: string
  headingIds?: boolean
  /** each paragraph, heading, list and image fades in on scroll (needs a RevealOnScroll around it) */
  reveal?: boolean
}

/** Renders rich text written in the CMS editor. Projects and articles each get one fixed look. */
export function RichText({ value, variant, className = '', headingIds = false, reveal = false }: Props) {
  if (!value?.root?.children?.length) return null
  const options: Options = { headingIds, used: new Set(), reveal }
  return (
    <div className={`prose ${variant === 'article' ? 'prose-article' : 'prose-project'} ${className}`}>
      {value.root.children.map((node, index) => (
        <Fragment key={index}>{renderNode(node, options, true)}</Fragment>
      ))}
    </div>
  )
}
