import type { Metadata } from 'next'

import { JsonLd } from '@/components/json-ld'
import { absoluteUrl, breadcrumbLd, graph, pageMetadata } from '@/lib/seo'
import { site } from '@/lib/site'

export const metadata: Metadata = pageMetadata({
  title: 'Contact Daniel Adeeri, product designer & engineer',
  description: `Get in touch with ${site.name} about product design, web, brand and AI projects. Send a message, chat on WhatsApp or email ${site.email}.`,
  path: '/contact',
})

/** The contact card itself lives in the site footer, which closes every page. */
export default function ContactPage() {
  return (
    <>
      <h1 className="sr-only">Contact {site.name}</h1>
      <div className="hidden h-[14px] md:block" />
      <JsonLd
        data={graph(
          {
            '@type': 'ContactPage',
            '@id': `${absoluteUrl('/contact')}#contact`,
            url: absoluteUrl('/contact'),
            name: `Contact ${site.name}`,
          },
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ]),
        )}
      />
    </>
  )
}
