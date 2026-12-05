'use client'

import { useEffect } from 'react'

/**
 * Makes a link to a section of the current page glide there.
 *
 * Smooth scrolling is deliberately not switched on for everything in CSS: it
 * would also animate the jump to the top of a newly opened page, and the return
 * to your old position after Back, so pages would appear to open and then
 * scroll by themselves. Instead it is turned on only for the moment such a link
 * is followed (see `html[data-glide]` in globals.css).
 */
export function GlideLinks() {
  useEffect(() => {
    const root = document.documentElement
    let timer = 0
    let target = ''

    const stop = () => {
      window.clearTimeout(timer)
      target = ''
      delete root.dataset.glide
    }

    // Also ends a glide that is still moving: left running, it would carry on
    // into whichever page opens next and leave it scrolled part of the way down.
    const halt = () => {
      stop()
      window.scrollTo({ top: window.scrollY, behavior: 'instant' })
    }

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || (link.target && link.target !== '_self')) return
      const url = new URL(link.href, location.href)
      if (url.origin !== location.origin) return
      halt()
      const samePage = url.pathname === location.pathname && url.search === location.search
      if (!samePage || !url.hash) return
      target = url.hash
      root.dataset.glide = ''
      // only needed while the scroll starts; one already moving keeps going
      timer = window.setTimeout(stop, 500)
    }

    // Back and Forward must land instantly. Some browsers also send this event
    // for the section link itself, before they scroll: that one is let through.
    const onHistoryMove = () => {
      if (location.hash !== target) halt()
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onHistoryMove)
    return () => {
      stop()
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onHistoryMove)
    }
  }, [])

  return null
}
