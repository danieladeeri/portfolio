'use client'

import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'

import { site } from '@/lib/site'

export type Story = { id: string; quote: string; name: string; role: string; rating: number; photo: string | null }

const secondsFor = (quote: string) => Math.min(16, Math.max(7, Math.round(quote.length / 24)))

/** Testimonials played like phone stories: they advance on their own, tap the sides to skip. */
export function Stories({ stories }: { stories: Story[] }) {
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const [inView, setInView] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const count = stories.length

  const go = useCallback((step: number) => setIndex((current) => (current + step + count) % count), [count])

  useEffect(() => {
    const el = frame.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (!count) return null
  const story = stories[index]
  const paused = held || !inView

  return (
    <div
      ref={frame}
      className="stories absolute inset-0 overflow-hidden rounded-[15.5%/7.6%] bg-dark text-white"
      data-paused={paused}
      style={{ '--story-duration': `${secondsFor(story.quote)}s` } as CSSProperties}
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      role="group"
      aria-roledescription="carousel"
      aria-label="Client testimonials"
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={story.id}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          {story.photo ? (
            <Image src={story.photo} alt="" fill sizes="(min-width: 40rem) 360px, 100vw" className="object-cover" />
          ) : null}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(38_38_38/0.8)_0%,rgb(38_38_38/0.68)_40%,rgb(38_38_38/0.86)_100%)]" />
        </motion.div>
      </AnimatePresence>

      <div className="absolute inset-0 flex flex-col px-[13.9%] pb-[13.9%] pt-[20.5%]">
        <div className="flex gap-2">
          {stories.map((item, i) => (
            <span
              key={`${item.id}-${i === index ? index : 'idle'}`}
              className="story-bar"
              data-state={i < index ? 'done' : i === index ? 'active' : 'todo'}
            >
              <span onAnimationEnd={i === index ? () => go(1) : undefined} />
            </span>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          <Image src="/img/avatar-dark.png" alt="" width={33} height={33} className="rounded-full" />
          <div>
            <p className="text-[14px] leading-[1.3]">{site.name}</p>
            <p className="text-[12px] leading-[1.2] text-white/70">{site.role}</p>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.figure
            key={story.id}
            className="mt-auto"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            aria-live="polite"
          >
            <Image
              src="/img/stars.svg"
              alt={`Rated ${story.rating} out of 5`}
              width={69}
              height={13}
              unoptimized
              style={{ clipPath: `inset(0 ${100 - (story.rating / 5) * 100}% 0 0)` }}
            />
            <blockquote className="mt-5 text-[16px] leading-[1.4] md:text-[18px]">{story.quote}</blockquote>
            <figcaption className="mt-10">
              <span className="block text-[14px] leading-[1.3]">{story.name}</span>
              <span className="mt-1.5 block text-[12px] leading-none text-white/70">{story.role}</span>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>

      <button
        type="button"
        className="absolute inset-y-0 left-0 w-[35%] cursor-w-resize"
        aria-label="Previous testimonial"
        onClick={() => go(-1)}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 w-[65%] cursor-e-resize"
        aria-label="Next testimonial"
        onClick={() => go(1)}
      />
    </div>
  )
}
