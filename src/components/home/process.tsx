import Image from 'next/image'

import { ArrowLink } from '@/components/buttons'
import { processSteps } from '@/lib/site'

/** The four-step working process. */
export function Process() {
  return (
    <section className="column mt-[62px] md:mt-[70px]" aria-labelledby="process-title">
      <div className="badge flex flex-col gap-1.5 p-[6px] md:p-[9px]">
        <header className="relative flex min-h-[138px] items-center gap-[22px] overflow-hidden rounded-tile bg-dark px-7 py-6 text-white md:min-h-[168px] md:px-11 md:py-8">
          <p className="font-display text-[89px] font-semibold leading-none tracking-[-0.03em] md:text-[104px]" aria-hidden>
            4
          </p>
          <div className="relative z-[1] max-w-[210px]">
            <h2 id="process-title" className="t-22">
              <span className="sr-only">4 </span>Step process
            </h2>
            <p className="t-13 mt-2.5 text-balance">
              Proven workflow that delivers smooth collaboration and great results, whether for full-time roles, ongoing or
              one-time projects.
            </p>
          </div>
          <Image
            src="/img/staircase.svg"
            alt=""
            width={124}
            height={164}
            unoptimized
            className="absolute -right-3 top-0.5 md:right-12"
          />
        </header>

        <ol className="flex flex-col gap-1.5">
          {processSteps.map((step, index) => {
            const titleFirst = index % 2 === 1
            const title = <h3 className="t-22">{step.title}</h3>
            const description = <p className="t-16 text-balance text-muted">{step.description}</p>
            return (
              <li
                key={step.title}
                className="grid grid-cols-[1fr_auto_1fr] items-start gap-x-5 rounded-tile bg-card px-4 py-[34px] md:gap-x-6 md:px-[30px] md:py-11"
              >
                <div className="text-right">{titleFirst ? title : description}</div>
                <div className="flex flex-col items-center gap-[18px] pt-0.5" aria-hidden>
                  <span className="grid size-[22px] place-items-center rounded-full bg-solid">
                    <span className="size-2 rounded-full bg-on-solid" />
                  </span>
                  <span className="text-[20px] leading-none text-ink">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <div>{titleFirst ? description : title}</div>
              </li>
            )
          })}
        </ol>

        <div className="flex justify-center pb-[18px] pt-6 md:pt-[22px]">
          <ArrowLink href="/contact">Scale your business or work with me</ArrowLink>
        </div>
      </div>
    </section>
  )
}
