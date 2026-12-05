'use client'

import { useEffect, useRef } from 'react'

type Props = { src: string; label?: string; controls?: boolean; className?: string }

/** A silent looping clip that only loads and plays while it is on screen. */
export function AutoVideo({ src, label, controls, className }: Props) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video || controls) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      video.controls = true
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => undefined)
        else video.pause()
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(video)
    return () => observer.disconnect()
  }, [controls])

  return (
    <video
      ref={ref}
      src={src}
      className={className}
      aria-label={label}
      controls={controls}
      muted={!controls}
      loop={!controls}
      playsInline
      preload={controls ? 'metadata' : 'none'}
    />
  )
}
