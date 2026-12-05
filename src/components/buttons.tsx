import Link from 'next/link'
import type { ReactNode } from 'react'

import { Icon } from './icon'

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/.test(href)

type LinkishProps = { href: string; children: ReactNode; className?: string }

function Anchor({ href, children, className }: LinkishProps) {
  if (isExternal(href)) {
    const web = href.startsWith('http')
    return (
      <a href={href} className={className} target={web ? '_blank' : undefined} rel={web ? 'noopener noreferrer' : undefined}>
        {children}
      </a>
    )
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  )
}

/** Pill button with the round arrow badge: dark on light pages, light on dark cards. */
export function ArrowButton({ href, children, tone = 'dark' }: LinkishProps & { tone?: 'dark' | 'light' }) {
  return (
    <Anchor href={href} className={`btn btn-arrow t-17 ${tone === 'dark' ? 'btn-dark' : 'btn-light'}`}>
      <span>{children}</span>
      <span className="btn-circle">
        <Icon name="arrowUpRight" size={10} />
      </span>
    </Anchor>
  )
}

export function GhostButton({ href, children }: LinkishProps) {
  return (
    <Anchor href={href} className="btn btn-ghost t-17">
      {children}
    </Anchor>
  )
}

/** Small "label ↗" link used under cards and lists. */
export function ArrowLink({ href, children, className = '' }: LinkishProps) {
  return (
    <Anchor href={href} className={`text-link t-14 ${className}`}>
      <span>{children}</span>
      <Icon name="arrowUpRightBold" size={16} />
    </Anchor>
  )
}

export function BackLink({ href, children }: LinkishProps) {
  return (
    <Link href={href} className="back-link t-14">
      <span className="back-link-circle">
        <Icon name="arrowLeft" size={14} />
      </span>
      <span>{children}</span>
    </Link>
  )
}
