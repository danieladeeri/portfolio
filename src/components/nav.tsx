'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { navLinks } from '@/lib/site'

import { Icon } from './icon'
import { ThemeToggle } from './theme-toggle'

/**
 * Floating pill navigation. On pages that open with the lanyard badge at the
 * very top (home, 404) it stays tucked away and flips in once you scroll.
 *
 * The page is sent from the server before it knows which page it is on, so
 * `hidden` starts unknown (null) and the stylesheet keeps the nav tucked away
 * on badge pages until the browser takes over. Starting from a guess instead
 * left the server's "shown" in place on the home page after load.
 */
export function Nav() {
  const pathname = usePathname()
  const [hidden, setHidden] = useState<boolean | null>(null)

  useEffect(() => {
    const tucksAway = () => {
      if (pathname === '/') return true
      const marker = document.querySelector<HTMLElement>('[data-nav-tuck]')
      return Boolean(marker && marker.offsetParent !== null)
    }
    const update = () => setHidden(tucksAway() && window.scrollY < 90)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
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
