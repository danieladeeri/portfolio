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
