'use client'

import Lenis from 'lenis'
import { useEffect } from 'react'

/**
 * Smooth, eased scrolling for the whole site (mouse wheel and trackpad), and
 * a glide to the section when a link points further down the same page.
 *
 * - Touch screens keep the phone's own scrolling, which is already smooth.
 * - With "reduce motion" switched on, scrolling stays plain and links jump.
 * - Following a link to another page, or going Back/Forward, first stops any
 *   glide still moving, so the next page opens at the right place.
 * - Anything that scrolls on its own (wide tables, embeds) scrolls natively.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      allowNestedScroll: true,
    })

    // stop a glide that is still moving
    const halt = () => {
      lenis.stop()
      lenis.start()
    }

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || (link.target && link.target !== '_self')) return
      const url = new URL(link.href, location.href)
      if (url.origin !== location.origin) return

      const samePage = url.pathname === location.pathname && url.search === location.search
      if (!samePage || !url.hash) {
        halt()
        return
      }

      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)))
      if (!target) return
      // glide there ourselves (Lenis allows for the space the nav takes up)
      event.preventDefault()
      event.stopPropagation()
      if (url.hash !== location.hash) history.pushState(history.state, '', url.hash)
      lenis.scrollTo(target)
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', halt)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', halt)
      lenis.destroy()
    }
  }, [])

  return null
}
