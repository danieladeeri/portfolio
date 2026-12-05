import Image from 'next/image'

import { Icon } from '@/components/icon'
import type { Testimonial } from '@/lib/types'

import { Stories, type Story } from './stories'

/** Social proof: testimonials inside a phone held in a hand. */
export function Testimonials({ items }: { items: Testimonial[] }) {
  const stories: Story[] = items.map((item) => ({
    id: String(item.id),
    quote: item.quote,
    name: item.name,
    role: item.role,
    rating: item.rating ?? 5,
    photo: item.photo?.url ?? null,
  }))
  if (!stories.length) return null

  return (
    <section className="column mt-[69px] md:mt-[100px] md:pb-[200px]" aria-labelledby="proof-title">
      <div className="flex flex-col items-center text-center">
        <h2 id="proof-title" className="t-50">
          There&apos;s proof of work
        </h2>
        <div className="mt-9 flex items-center rounded-full bg-white p-1 shadow-[inset_0_0_0_1px_var(--color-line)]">
          {['/img/proof-1.jpg', '/img/proof-2.jpg', '/img/proof-3.jpg'].map((src, index) => (
            <Image
              key={src}
              src={src}
              alt=""
              width={34}
              height={34}
              className={`rounded-full ring-2 ring-white ${index ? '-ml-[9px]' : ''}`}
            />
          ))}
          <span className="-ml-[9px] grid size-[34px] place-items-center rounded-full bg-cyan text-dark ring-2 ring-white">
            <Icon name="heart" size={16} />
          </span>
        </div>
        <p className="t-14 mt-[22px]">
          <span className="block">Loved by those</span>
          <span className="block text-muted">who value design that works.</span>
        </p>
      </div>

      <div id="phone" className="relative mx-auto mt-[50px] aspect-[360/750] md:mt-[60px] w-full max-w-[360px]">
        {/* neighbouring cards peeking in from both sides */}
        <span
          className="absolute right-[calc(100%+33px)] top-0 hidden h-full w-[550px] rounded-card bg-gradient-to-l from-surface to-white md:block"
          aria-hidden
        />
        <span
          className="absolute left-[calc(100%+33px)] top-0 hidden h-full w-[550px] rounded-card bg-gradient-to-r from-surface to-white md:block"
          aria-hidden
        />
        <Image
          src="/img/phone-hand.png"
          alt=""
          width={731}
          height={978}
          className="pointer-events-none absolute -left-[88px] -top-[30px] hidden max-w-none [mask-image:linear-gradient(#000_72%,transparent_98%)] md:block"
        />
        <Stories stories={stories} />
        <Image
          src="/img/phone-frame.png"
          alt=""
          width={461}
          height={941}
          className="pointer-events-none absolute -left-[2.78%] -top-[1.4%] h-[102.8%] w-[105.56%] max-w-none"
        />
      </div>
    </section>
  )
}
