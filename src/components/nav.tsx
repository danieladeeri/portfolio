'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { navLinks } from '@/lib/site'

import { Icon } from './icon'
import { ThemeToggle } from './theme-toggle'

/** How far down the page you scroll before the nav flips in, in pixels. */
const REVEAL_AT = 90

/**
 * Floating pill navigation. On every page it stays tucked away at the very
 * top and flips in once you scroll. A page too short to scroll that far shows
 * it straight away, so the nav is never out of reach.
 *
 * `hidden` starts unknown (null) and the stylesheet keeps the nav tucked away
 * until the browser takes over, so it never shows for a moment on load.
 */
export function Nav() {
  const pathname = usePathname()
  const [hidden, setHidden] = useState<boolean | null>(null)

  useEffect(() => {
    const update = () => {
      const canScroll = document.documentElement.scrollHeight - window.innerHeight > REVEAL_AT
      setHidden(canScroll && window.scrollY < REVEAL_AT)
    }
    update()
    // the page can grow after load (images, fonts), which changes whether it scrolls
    const resize = new ResizeObserver(update)
    resize.observe(document.body)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      resize.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [pathname])

  const isCurrent = (href: string) => href !== '/#services' && pathname.startsWith(href)

  return (
    <header className="nav-wrap">
      <nav className="nav-pill t-15" aria-label="Main" data-hidden={hidden ?? undefined} inert={hidden ?? undefined}>
        <Link href="/" aria-label="Home" className="nav-link grid place-items-center" aria-current={pathname === '/' ? 'page' : undefined}>
          <Icon name="home" size={20} />
        </Link>
        {navLinks.map((link) => (
          <Link key={link.href} href={link.href} className="nav-link" aria-current={isCurrent(link.href) ? 'page' : undefined}>
            {link.label}
          </Link>
        ))}
        <ThemeToggle />
        <Link href="/contact" className="nav-contact" aria-current={pathname === '/contact' ? 'page' : undefined}>
          Contact
        </Link>
      </nav>
    </header>
  )
}
