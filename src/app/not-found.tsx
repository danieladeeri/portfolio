import type { Metadata } from 'next'

import { ArrowButton } from '@/components/buttons'
import { Lanyard } from '@/components/lanyard'

export const metadata: Metadata = {
  title: 'Page not found - Daniel Adeeri',
  robots: { index: false, follow: true },
}

export default function NotFound() {
  return (
    <section className="column pt-[112px] md:pt-[145px]" data-nav-tuck aria-labelledby="not-found-title">
      <div className="badge px-[6px] pb-[9px] pt-[41px] md:px-[9px]">
        <Lanyard />
        <div className="rounded-inner bg-card px-[30px] pb-[40px] pt-[50px] shadow-card md:px-[50px] md:pb-[50px] md:pt-[60px]">
          <p className="font-display text-[110px] font-semibold leading-none tracking-[-0.05em] md:text-[150px]" aria-hidden>
            404
          </p>
          <h1 id="not-found-title" className="t-22 mt-8">
            Page not found
          </h1>
          <p className="t-16 mt-4 text-muted">The page you are looking for could not be found</p>
          <div className="mt-[52px]">
            <ArrowButton href="/">Go back home</ArrowButton>
          </div>
        </div>
      </div>
    </section>
  )
}
