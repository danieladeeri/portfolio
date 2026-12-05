import Image from 'next/image'

import { ArrowButton, GhostButton } from '@/components/buttons'
import { Icon } from '@/components/icon'
import { Lanyard } from '@/components/lanyard'
import { SocialLinks } from '@/components/social-links'
import { copy, site } from '@/lib/site'

/** The badge on a lanyard that opens the home page. */
export function Hero() {
  return (
    <section id="hero" className="column pt-[112px] md:pt-[123px]" data-nav-tuck aria-labelledby="hero-title">
      <div className="badge px-[6px] pb-[22px] pt-[28px] md:px-[9px]">
        <Lanyard />
        <div className="flex flex-col gap-[26px] rounded-inner bg-card px-[30px] pb-[34px] pt-[26px] shadow-card md:gap-[35px] md:px-[50px] md:pb-[50px] md:pt-[30px]">
          <div className="flex gap-2.5" aria-hidden>
            <span className="h-1 flex-1 rounded-full bg-line" />
            <span className="h-1 flex-1 rounded-full bg-line" />
            <span className="h-1 flex-1 rounded-full bg-line" />
          </div>

          <div className="flex items-start gap-[18px]">
            <Image src="/img/avatar.jpg" alt={site.name} width={60} height={60} priority className="size-[54px] rounded-full md:size-[60px]" />
            <div>
              <p className="t-22">{site.fullName}</p>
              <p className="t-14 mt-1.5 text-muted">{site.role}</p>
              <div className="mt-3">
                <SocialLinks variant="bare" />
              </div>
            </div>
          </div>

          <h1 id="hero-title" className="t-50 !leading-none">
            {copy.heroHeadline}
          </h1>

          <p className="t-16 text-muted">{copy.heroBody}</p>

          <div className="flex flex-wrap gap-2.5">
            <ArrowButton href="/contact">Contact me</ArrowButton>
            <GhostButton href="/projects">My work</GhostButton>
          </div>
        </div>

        <p className="t-13 mt-[22px] flex items-center justify-center gap-1.5">
          <Icon name="cursor" size={14} />
          <span>
            <span className="text-muted">Available</span> Worldwide
          </span>
        </p>
      </div>
    </section>
  )
}
