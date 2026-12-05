import { safeAspect } from '@/lib/format'

/** Works out the privacy-friendly player address for a Vimeo or YouTube link. */
const playerUrl = (raw: string): string | null => {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = url.pathname.split('/').filter(Boolean).find((part) => /^\d+$/.test(part))
    return id ? `https://player.vimeo.com/video/${id}?dnt=1&title=0&byline=0&portrait=0` : null
  }
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1)
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const id = url.searchParams.get('v') || url.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1]
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
  }
  return null
}

export function Embed({ url, aspectRatio, title }: { url: string; aspectRatio?: string | null; title: string }) {
  const src = playerUrl(url)
  if (!src) {
    return (
      <p>
        <a href={url} target="_blank" rel="noopener noreferrer">
          Watch the video
        </a>
      </p>
    )
  }
  return (
    <div className="embed" style={{ aspectRatio: safeAspect(aspectRatio) }}>
      <iframe
        src={src}
        title={title}
        loading="lazy"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  )
}
