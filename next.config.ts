import type { NextConfig } from 'next'

/**
 * Images are served from the CMS (and, in production, from Supabase Storage).
 * Next.js only optimises images from hosts listed here.
 */
const cmsUrl = new URL(process.env.CMS_URL || 'http://localhost:3001')
const mediaHosts = (process.env.MEDIA_HOSTS || '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean)
const isLocalCms = ['localhost', '127.0.0.1'].includes(cmsUrl.hostname)

// The private finance tracker has its own address, finance.<this site's domain>.
const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000')
const financeUrl = `${siteUrl.protocol}//finance.${siteUrl.host.replace(/^www\./, '')}`
const onFinance = [{ type: 'host' as const, value: 'finance\\..+' }]
const privatePage = [
  // keep it out of search engines, and out of frames altogether
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'Referrer-Policy', value: 'same-origin' },
  // nobody's browser or cache keeps a copy
  { key: 'Cache-Control', value: 'private, no-store' },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // the local CMS runs on localhost, which Next.js blocks by default
    dangerouslyAllowLocalIP: isLocalCms,
    remotePatterns: [
      {
        protocol: cmsUrl.protocol.replace(':', '') as 'http' | 'https',
        hostname: cmsUrl.hostname,
        port: cmsUrl.port,
        pathname: '/api/media/**',
      },
      { protocol: 'https', hostname: '**.supabase.co', pathname: '/storage/v1/object/public/**' },
      ...mediaHosts.map((hostname) => ({ protocol: 'https' as const, hostname })),
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // only this site and the CMS (for live preview) may embed pages in a frame
          { key: 'Content-Security-Policy', value: `frame-ancestors 'self' ${cmsUrl.origin}` },
        ],
      },
      { source: '/finance', headers: privatePage },
      { source: '/:path*', has: onFinance, headers: privatePage },
    ]
  },
  async rewrites() {
    return { beforeFiles: [{ source: '/', has: onFinance, destination: '/finance' }], afterFiles: [], fallback: [] }
  },
  async redirects() {
    return [
      { source: '/finance', missing: onFinance, destination: financeUrl, permanent: false },
      { source: '/finance', has: onFinance, destination: '/', permanent: false },
      // only the tracker lives on that address; every other page stays on the main one
      { source: '/:path((?!_next/|finance$)[^.]+)', has: onFinance, destination: `${siteUrl.origin}/:path`, permanent: false },
    ]
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
