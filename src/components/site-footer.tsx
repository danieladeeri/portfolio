import { cacheLife } from 'next/cache'
import Image from 'next/image'

import { copy, site } from '@/lib/site'

import { ArrowLink } from './buttons'
import { ContactForm } from './contact-form'
import { Icon } from './icon'
import { SocialLinks } from './social-links'

async function currentYear(): Promise<number> {
  'use cache'
  cacheLife('days')
  return new Date().getFullYear()
}

/** Closes every page: profile, contact form and direct contact details. */
export async function SiteFooter() {
  const year = await currentYear()
  return (
    <footer className="column pb-[10px] pt-[50px] md:pb-[100px] md:pt-[80px]">
      <div className="flex flex-col items-center text-center">
        <Image src="/img/avatar.jpg" alt={site.name} width={70} height={70} className="size-[66px] rounded-full md:size-[70px]" />
        <p className="t-22 mt-4">{site.fullName}</p>
        <p className="t-14 mt-1 text-muted">{site.role}</p>
        <ArrowLink href="/about" className="mt-3">
          About me
        </ArrowLink>
        <div className="mt-4 md:mt-5">
          <SocialLinks variant="circles" />
        </div>
      </div>

      <section id="contact" className="badge mt-10 px-[6px] pb-[17px] pt-[6px] md:px-[9px] md:pb-[26px] md:pt-[9px]" aria-labelledby="contact-title">
        <div className="flex flex-col gap-7 rounded-tile bg-card px-[30px] pb-[31px] pt-[39px] text-center shadow-card md:gap-12 md:p-[60px]">
          <div>
            <h2 id="contact-title" className="t-50">
              Contact me
            </h2>
            <p className="t-17 mx-auto mt-[18px] max-w-[412px] text-balance text-muted md:mt-7">{copy.contactIntro}</p>
          </div>

          <ContactForm />

          <address className="flex flex-col items-center not-italic">
            <p className="t-14 flex items-center gap-2.5 text-muted">
              <Icon name="whatsapp" size={19} className="text-ink" />
              Let’s chat!
            </p>
            <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="t-26 mt-2 text-green md:mt-3 hover:underline">
              {site.phone}
            </a>
            <p className="t-14 mt-[18px] flex items-center gap-2.5 text-muted md:mt-[22px]">
              <Icon name="envelope" size={19} className="text-ink" />
              Or send a direct e-mail
            </p>
            <a href={`mailto:${site.email}`} className="t-26 mt-3 text-green hover:underline">
              {site.email}
            </a>
            <p className="t-14 mt-[19px] text-muted md:mt-[21px]">© Copyright {year}. All rights Reserved.</p>
          </address>
        </div>
      </section>
    </footer>
  )
}
