import Image from 'next/image'

import type { Media } from '@/lib/types'

type Props = {
  media: Media | null | undefined
  alt?: string
  sizes: string
  className?: string
  priority?: boolean
  /** Fill the parent box instead of using the image's own dimensions. */
  fill?: boolean
}

/** A big WebP at modest dimensions is an animation (the covers converted from GIF). */
const looksAnimated = (media: Media): boolean => {
  const filesize = (media as { filesize?: number }).filesize ?? 0
  const pixels = (media.width ?? 0) * (media.height ?? 0)
  return media.mimeType === 'image/webp' && filesize > 1_000_000 && pixels > 0 && pixels <= 2_000_000
}

/**
 * An image from the CMS, resized and re-encoded by Next.js on demand.
 * Vector files and animations are passed through untouched.
 */
export function CmsImage({ media, alt, sizes, className, priority, fill }: Props) {
  if (!media?.url) return null
  const type = media.mimeType || ''
  const passThrough = type === 'image/svg+xml' || type === 'image/gif' || looksAnimated(media)
  const text = alt ?? media.alt ?? ''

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
