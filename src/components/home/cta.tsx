import Image from 'next/image'

import { ArrowButton } from '@/components/buttons'

export function Cta() {
  return (
    <section id="banner" className="column mt-[71px] md:mt-[110px]" aria-labelledby="cta-title">
      <div className="relative isolate flex flex-col items-center justify-center overflow-hidden rounded-inner bg-ink px-[30px] py-[80px] text-center text-white md:min-h-[520px] md:py-[119px]">
        <Image
          src="/img/cta-bg.jpg"
          alt=""
          fill
          sizes="(min-width: 40rem) 550px, 100vw"
          className="-z-20 object-cover"
        />
        <span className="absolute inset-0 -z-10 bg-[#171717]/65" aria-hidden />
        <h2 id="cta-title" className="t-50 max-w-[490px]">
          High performer with hands-on experience
        </h2>
        <p className="t-17 mt-[18px] max-w-[425px] text-balance text-white/85 md:mt-6">
          I’ve worked with startups and enterprises to provide solutions that drive results.
        </p>
        <div className="mt-[35px] md:mt-10">
          <ArrowButton href="/contact" tone="light">
            Work with me
          </ArrowButton>
        </div>
      </div>
    </section>
  )
}
