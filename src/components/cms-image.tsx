import Image from 'next/image'

import { isAnimated } from '@/lib/still'
import type { Media } from '@/lib/types'

import { AnimatedCover } from './animated-cover'

type Props = {
  media: Media | null | undefined
  alt?: string
  sizes: string
  className?: string
  priority?: boolean
  /** Fill the parent box instead of using the image's own dimensions. */
  fill?: boolean
  /** First frame of an animation, shown while the animation loads. */
  still?: string
}

/**
 * An image from the CMS, resized and re-encoded by Next.js on demand.
 * Vector files and animations are passed through untouched.
 */
export function CmsImage({ media, alt, sizes, className, priority, fill, still }: Props) {
  if (!media?.url) return null
  const type = media.mimeType || ''
  const passThrough = type === 'image/svg+xml' || type === 'image/gif' || isAnimated(media)
  const text = alt ?? media.alt ?? ''

  if (fill && still && isAnimated(media)) {
    return <AnimatedCover src={media.url} still={still} alt={text} sizes={sizes} className={className} priority={priority} />
  }
  if (fill || !media.width || !media.height) {
    return (
      <Image
        src={media.url}
        alt={text}
        fill
        sizes={sizes}
        className={className}
        priority={priority}
        unoptimized={passThrough}
      />
    )
  }
  return (
    <Image
      src={media.url}
      alt={text}
      width={media.width}
      height={media.height}
      sizes={sizes}
      className={className}
      priority={priority}
      unoptimized={passThrough}
    />
  )
}
