import Image from 'next/image'

import { Icon } from '@/components/icon'

function Stat({ value, first, second, wrap }: { value: string; first: string; second: string; wrap?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <p className="t-stat relative pr-[15px] md:pr-[18px]">
        {value}
        <Icon name="plusSharp" size={22} className="absolute -top-2.5 right-0 size-[17px] text-dark md:-top-3.5 md:size-[22px]" />
        <span className="sr-only">+</span>
      </p>
      <p className={`text-[11px] leading-[1.3] md:text-[14px] ${wrap ? 'max-w-[104px] md:max-w-[150px]' : 'whitespace-nowrap'}`}>
        <span className="block text-muted">{first}</span>
        <span className="block">{second}</span>
      </p>
    </div>
  )
}

/** Experience at a glance: years, a portrait, and the satisfaction rate. */
export function Experience() {
  return (
    <section id="tiles" className="column mt-[48px] md:mt-[65px]" aria-labelledby="experience-title">
      <h2 id="experience-title" className="t-38 text-inset">
        Professional Experience
      </h2>

      <div className="mt-[30px] flex items-center justify-center gap-3 rounded-inner border border-line px-3 py-11 md:gap-[43px] md:px-[50px] md:py-[60px]">
        <Stat value="8" first="Years of experience" second="in Design & Building" />
        <Stat value="3" first="Years of experience" second="in Project & Product Management" wrap />
      </div>

      <div className="relative mt-3 grid grid-cols-2 gap-1">
        <div className="relative aspect-square overflow-hidden rounded-inner bg-dark">
          <Image
            src="/img/portrait.jpg"
            alt="Portrait of Daniel Adeeri"
            fill
            sizes="(min-width: 40rem) 273px, 50vw"
            className="object-cover object-top"
          />
        </div>
        <div className="flex aspect-square flex-col justify-between rounded-inner bg-dark p-6 text-white md:p-10">
          <Image src="/img/dots.svg" alt="" width={193} height={40} unoptimized className="w-full max-w-[193px] max-md:invisible" />
          <div>
            <p className="flex items-end gap-1">
              <span className="t-stat">95</span>
              <span className="font-display text-[19px] font-semibold leading-none md:text-[23px]">%</span>
            </p>
            <p className="t-14 mt-3">
              <span className="block text-white/60">
                <span className="md:hidden">Client satisfaction rate</span>
                <span className="max-md:hidden">Satisfaction rate</span>
              </span>
              <span className="block">built on trust and results.</span>
            </p>
          </div>
        </div>
        <span
          className="absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-dark/85 text-white backdrop-blur"
          aria-hidden
        >
          <Icon name="checks" size={20} />
        </span>
      </div>
    </section>
  )
}
