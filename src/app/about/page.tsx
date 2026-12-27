import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { ArrowButton, GhostButton } from '@/components/buttons'
import { Education } from '@/components/home/education'
import { Experience } from '@/components/home/experience'
import { JsonLd } from '@/components/json-ld'
import { getEducation } from '@/lib/cms'
import { absoluteUrl, authorLd, breadcrumbLd, graph, pageMetadata } from '@/lib/seo'
import { clients, countries, site } from '@/lib/site'

export const metadata: Metadata = pageMetadata({
  title: 'About Daniel Adeeri, product designer & engineer',
  description:
    'Who Daniel Adeeri is, what he designs and builds, who he has worked with, his certifications, and how to hire him for a project or a full-time role.',
  path: '/about',
})

const textLink = 'text-blue underline decoration-1 underline-offset-[3px] hover:decoration-2'

/** One question a client or recruiter asks, answered in the first sentence. */
function Answer({ question, children }: { question: string; children: ReactNode }) {
  return (
    <div className="border-t border-line py-[25px] md:py-[30px]">
      <h3 className="t-22">{question}</h3>
      <p className="t-16 mt-3 text-muted">{children}</p>
    </div>
  )
}

export default async function AboutPage() {
  const education = await getEducation()
  const names = clients.map((client) => client.name)

  return (
    <>
      <section className="column pt-[60px] md:pt-[110px]" aria-labelledby="about-title">
        <div className="text-center">
          <Image src="/img/avatar.jpg" alt={site.name} width={80} height={80} priority className="mx-auto size-[70px] rounded-full md:size-20" />
          <h1 id="about-title" className="t-50 mt-6">
            About me
          </h1>
          <p className="t-17 mx-auto mt-[18px] max-w-[495px] text-balance text-muted md:mt-6">
            I’m Daniel Adeeri, a product designer and engineer. I take products, brands and websites from a first idea to something
            people can use, designing them and building them in code.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            <ArrowButton href="/contact">Contact me</ArrowButton>
            <GhostButton href="/projects">My work</GhostButton>
          </div>
        </div>
      </section>

      <Experience />

      <section className="column mt-[65px] md:mt-[105px]" aria-labelledby="questions-title">
        <div className="mx-auto max-w-[490px] text-inset">
          <h2 id="questions-title" className="t-38">
            Good to know
          </h2>
          <p className="t-17 mb-[30px] mt-[15px] text-muted md:mt-2.5">What people ask before we work together.</p>

          <Answer question="What do you do?">
            I design and build mobile apps, web apps and websites. I also create brand identities, motion and marketing design, manage
            projects, and train and evaluate AI models with AI labs.
          </Answer>
          <Answer question="Do you only design, or do you build too?">
            Both. I design the product and write the code behind it. You can see both sides in{' '}
            <Link href="/projects/teloa" className={textLink}>
              Teloa
            </Link>{' '}
            and{' '}
            <Link href="/projects/rostro" className={textLink}>
              Rostro
            </Link>
            .
          </Answer>
          <Answer question="Who have you worked with?">
            {names.slice(0, -1).join(', ')} and {names[names.length - 1]}, among others.
          </Answer>
          <Answer question="How much experience do you have?">
            More than 8 years in design and building, and more than 3 in project and product management. I’m a certified Project
            Management Professional (PMP)® and hold a Master of Information Technology from the University of Lagos.
          </Answer>
          <Answer question="Where are you based?">
            I work remotely with clients worldwide and travel while I do it. I’ve visited {countries.length} new countries since
            December 2025.
          </Answer>
          <Answer question="How can I hire you?">
            Send me a message on the{' '}
            <Link href="/contact" className={textLink}>
              contact page
            </Link>{' '}
            or email{' '}
            <a href={`mailto:${site.email}`} className={textLink}>
              {site.email}
            </a>
            . I take full-time roles, ongoing work and one-time projects, and I reply within 6 hours.
          </Answer>
        </div>
      </section>

      <Education items={education} />

      <JsonLd
        data={graph(
          {
            '@type': 'AboutPage',
            '@id': `${absoluteUrl('/about')}#about`,
            url: absoluteUrl('/about'),
            name: `About ${site.name}`,
            mainEntity: authorLd,
          },
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ]),
        )}
      />
    </>
  )
}
