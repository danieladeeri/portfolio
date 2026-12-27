import type { CSSProperties } from 'react'

import { safeAspect } from '@/lib/format'
import type { GalleryImage, SectionBlock } from '@/lib/types'

import { AutoVideo } from './auto-video'
import { CmsImage } from './cms-image'
import { Demo } from './demos'
import { Embed } from './embed'
import { RichText } from './rich-text'

/** Works out which "half" images are left without a partner and widens them. */
const layoutSizes = (items: GalleryImage[]): ('full' | 'half')[] => {
  const sizes: ('full' | 'half')[] = []
  let run = 0
  for (const [index, item] of items.entries()) {
    if (item.size !== 'half') {
      run = 0
      sizes.push('full')
      continue
    }
    run += 1
    const next = items[index + 1]
    const endsRun = !next || next.size !== 'half'
    sizes.push(endsRun && run % 2 === 1 ? 'full' : 'half')
  }
  return sizes
}

/** Marks the right-hand image of each pair: it fades in just after the left one. */
const rightHandOnes = (sizes: ('full' | 'half')[]): boolean[] => {
  let column = 0
  return sizes.map((size) => {
    column = size === 'half' ? column + 1 : 0
    return size === 'half' && column % 2 === 0
  })
}

/**
 * Images in a case study. Every project uses this one component, so widths,
 * spacing and corner radius are identical everywhere. A lone "half" image at
 * the end of a row is widened so there are no gaps.
 */
export function Gallery({ images, eager }: { images: GalleryImage[]; eager?: boolean }) {
  const items = images.filter((item) => item.image?.url)
  if (!items.length) return null

  const sizes = layoutSizes(items)
  const second = rightHandOnes(sizes)

  return (
    <div className="breakout gallery">
      {items.map((item, index) => (
        <figure
          key={item.id ?? index}
          className="gallery-item"
          data-size={sizes[index]}
          data-reveal=""
          style={second[index] ? ({ '--reveal-delay': '90ms' } as CSSProperties) : undefined}
        >
          <CmsImage
            media={item.image}
            sizes={sizes[index] === 'full' ? '(min-width: 78rem) 1180px, 100vw' : '(min-width: 78rem) 585px, (min-width: 40rem) 50vw, 100vw'}
            priority={eager && index === 0}
          />
        </figure>
      ))}
    </div>
  )
}

/** One content block inside a case-study section. */
export function ProjectBlock({ block, context }: { block: SectionBlock; context: string }) {
  switch (block.blockType) {
    case 'richText':
      return <RichText value={block.content} variant="project" reveal />
    case 'gallery':
      return <Gallery images={block.images ?? []} />
    case 'video':
      return block.video?.url ? (
        <div className="breakout">
          <div className="gallery-item" data-reveal="" style={{ aspectRatio: safeAspect(block.aspectRatio) }}>
            <AutoVideo
              src={block.video.url}
              label={block.video.alt || `${context} video`}
              controls={Boolean(block.controls)}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      ) : null
    case 'embed':
      return (
        <div className="breakout" data-reveal="">
          <Embed url={block.url} aspectRatio={block.aspectRatio} title={`${context} video`} />
        </div>
      )
    case 'interactive':
      return <Demo name={block.demo} caption={block.caption} />
    default:
      return null
  }
}
