'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

type Props = { src: string; still: string; alt: string; sizes: string; className?: string; priority?: boolean }

/**
 * An animated cover that shows its first frame immediately, then swaps in the
 * animation once the page has loaded and the cover is near the screen.
 * Visitors who ask for less motion, or less data, keep the still.
 */
export function AnimatedCover({ src, still, alt, sizes, className, priority }: Props) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [wanted, setWanted] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    const box = anchor.current?.parentElement
    if (!box || saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let observer: IntersectionObserver | undefined
    const watch = () => {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return
          setWanted(true)
          observer?.disconnect()
        },
        { rootMargin: '300px 0px' },
      )
      observer.observe(box)
    }
    if (document.readyState === 'complete') watch()
    else window.addEventListener('load', watch, { once: true })
    return () => {
      window.removeEventListener('load', watch)
      observer?.disconnect()
    }
  }, [])

  return (
    <>
      <span ref={anchor} hidden />
      <Image src={still} alt={alt} fill sizes={sizes} className={className} priority={priority} />
      {wanted ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          className={className}
          style={{ visibility: playing ? 'visible' : 'hidden' }}
          onLoad={() => setPlaying(true)}
          loading="eager"
          unoptimized
        />
      ) : null}
    </>
  )
}
