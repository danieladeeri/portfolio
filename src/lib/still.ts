import type { Media } from './types'

/** A big WebP at modest dimensions is an animation (the covers converted from GIF). */
export const isAnimated = (media: Media): boolean => {
  const pixels = (media.width ?? 0) * (media.height ?? 0)
  return media.mimeType === 'image/webp' && (media.filesize ?? 0) > 1_000_000 && pixels > 0 && pixels <= 2_000_000
}

/** Where the first frame of a project's artwork lives. New artwork gets a new id, so the address changes with it. */
export const stillPath = (slug: string, media: Media): string => `/still/${slug}/${media.id}.webp`
