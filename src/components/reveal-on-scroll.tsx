'use client'

import { useEffect, useRef, type ReactNode } from 'react'

type Props = { as?: 'div' | 'article'; className?: string; children: ReactNode }

/**
 * Fades up every element marked `data-reveal` inside it the first time that
 * element scrolls into view. Used by the project and article templates, where
 * the pieces are too many (and too varied) to wrap one by one.
 *
 * Nothing is hidden until this has run and seen where everything is, so:
 * - what is on screen when the page opens simply stays there (no flash, and no
 *   wait for scripts before the first screen can be read);
 * - content you have already passed (after Back, or a link to a section) is
 *   shown without animating;
 * - without scripts, or with reduced motion, the page is just plain.
 *
 * The styles are in globals.css under "reveal on scroll".
 */
export function RevealOnScroll({ as: Tag = 'div', className, children }: Props) {
  const ref = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const root = ref.current
    if (!root || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const met = new WeakSet<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement
          const { top, bottom } = entry.boundingClientRect
          // the first report says where the element is right now: on screen or above it counts as seen
          const alreadyThere = !met.has(el) && top < window.innerHeight
          met.add(el)
          if (entry.isIntersecting || alreadyThere || bottom < 0) {
            el.dataset.shown = ''
            observer.unobserve(el)
          }
        }
        // from here on, whatever is still unmarked waits below the screen
        root.dataset.revealOn = ''
      },
      { rootMargin: '0px 0px -8% 0px' },
    )

    const watch = (scope: ParentNode) => {
      for (const el of scope.querySelectorAll<HTMLElement>('[data-reveal]:not([data-shown])')) observer.observe(el)
    }
    watch(root)

    // content can be replaced while the page is open (live preview from the CMS)
    const additions = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement)) continue
          if (node.matches('[data-reveal]:not([data-shown])')) observer.observe(node)
          watch(node)
        }
      }
    })
    additions.observe(root, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
      additions.disconnect()
    }
  }, [])

  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  )
}
