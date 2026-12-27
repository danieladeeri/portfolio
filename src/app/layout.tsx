import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { Geist_Pixel, Manrope } from 'next/font/google'

import { JsonLd } from '@/components/json-ld'
import { Nav } from '@/components/nav'
import { SiteFooter } from '@/components/site-footer'
import { SmoothScroll } from '@/components/smooth-scroll'
import { FEED, graph, personLd, websiteLd } from '@/lib/seo'
import { SITE_URL, site } from '@/lib/site'
import { THEME_COLORS, themeScript } from '@/lib/theme'

import './globals.css'

const pixel = Geist_Pixel({ weight: '400', subsets: ['latin'], variable: '--font-pixel', display: 'swap', adjustFontFallback: false })
const manrope = Manrope({ weight: '600', subsets: ['latin'], variable: '--font-manrope', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: site.title,
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.name, url: SITE_URL }],
  creator: site.name,
  publisher: site.name,
  alternates: {
    canonical: '/',
    types: FEED,
  },
  icons: {
    icon: [
      { url: '/icon-light.png', type: 'image/png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark.png', type: 'image/png', media: '(prefers-color-scheme: dark)' },
    ],
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: site.name,
    title: site.title,
    description: site.description,
    locale: 'en_US',
    images: [{ url: '/og-v2.jpg', width: 1200, height: 630, alt: site.title }],
  },
  twitter: {
    card: 'summary_large_image',
    title: site.title,
    description: site.description,
    creator: site.twitterHandle,
    images: ['/og-v2.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  formatDetection: { telephone: false },
  // proves ownership to Bing Webmaster Tools; it has to stay for the site to remain verified
  verification: { other: { 'msvalidate.01': 'B1C7D6981B46614B84DAB67E1CE7FAAD' } },
}

export const viewport: Viewport = {
  themeColor: THEME_COLORS.dark,
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${pixel.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        {/* Runs before the first paint: lets scroll-reveal styles apply only when
            scripts run, and puts back a visitor's light-theme choice (dark is the default). */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a
          href="#main"
          className="t-14 sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-dark focus:px-5 focus:py-3 focus:text-white"
        >
          Skip to content
        </a>
        {/* reads the current path, which is only known at request time on preview pages */}
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
        <main id="main">{children}</main>
        <SiteFooter />
        <SmoothScroll />
        <JsonLd data={graph(personLd(), websiteLd())} />
      </body>
    </html>
  )
}
