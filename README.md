# Portfolio

The public site for danieladeeri.com: home, projects, articles and contact.
Built with Next.js (App Router), React, TypeScript and Tailwind CSS.

Projects, articles, testimonials and education come from the CMS in the
separate `portfolio-cms` repository. Everything else (hero copy, skills,
process steps, client logos, social links) lives in `src/lib/site.ts`.

## Run it locally

You need Node 22 or newer, pnpm, and the CMS running on port 3001
(see that repo's README).

```bash
pnpm install
```

```bash
cp .env.example .env.local
```

Fill in `REVALIDATE_SECRET` and `PREVIEW_SECRET` with the same values the CMS uses, then:

```bash
pnpm dev
```

The site is at http://localhost:3000.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Production build (the CMS must be reachable: pages are prebuilt from it) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint |

## How content gets here

- `src/lib/cms.ts` reads the CMS's REST API. Results are cached and tagged
  (`projects`, `projects:<slug>`, `articles`, ...).
- When you publish, unpublish or delete something in the CMS, it calls
  `POST /api/revalidate` here with the shared `REVALIDATE_SECRET`, and only the
  affected pages are refreshed. Without that call, pages refresh hourly.
- The "Preview" button in the CMS opens `/preview/<collection>/<slug>` with the
  `PREVIEW_SECRET`. That page shows unpublished drafts, updates as you save, and
  is never indexed.

## One template each

Every project renders through `src/components/project-view.tsx` and every
article through `src/components/article-view.tsx`, so they all share the same
structure, type sizes, image widths and corner radius. To change how all
projects or all articles look, change that one file.

- Project: badge (cover, client, category, optional role, date, website) →
  title → summary → links → showcase images → overview blocks →
  "Project Activities" contents list (built automatically from the sections) →
  sections (text, images, video, Vimeo/YouTube).
- Article: back link → title → author and date → excerpt → cover image or
  video → body.

## SEO

- Per-page title, description and canonical URL (`src/lib/seo.ts`). Projects and
  articles use the "SEO" tab in the CMS and fall back to their own title/tagline/excerpt.
- Link-preview image per project and article: the "Link preview image" in the
  CMS, else the entry's cover (articles: cover, else thumbnail). Images are
  resized to 1200px wide on the way out. List pages use `public/og.jpg`.
- Structured data (JSON-LD): Person and WebSite on every page, CreativeWork for
  projects, BlogPosting for articles, breadcrumbs, Blog and ContactPage.
- `/sitemap.xml`, `/robots.txt`, `/feed.xml` (RSS) and a web manifest are generated.
- Unknown project/article addresses return a real 404 (`src/proxy.ts`).
- Images are served in AVIF/WebP at the size each screen needs; fonts are self-hosted.

## Forms

The contact form and newsletter sign-up are server actions in
`src/app/actions.ts`. They send through [Resend](https://resend.com): contact
messages are emailed to `CONTACT_TO_EMAIL`, and newsletter sign-ups are saved
as Resend contacts on the list (segment) in `RESEND_SEGMENT_ID`. Saving
contacts needs a full-access API key; if it fails, or no list is set, the
address is emailed to you instead. Both forms have a hidden honeypot field
against bots.

## Deploying (Vercel)

1. Deploy the CMS first so it has a public address.
2. Import this repository into Vercel.
3. Add the variables from `.env.example`. `NEXT_PUBLIC_SITE_URL` is the final
   domain (`https://danieladeeri.com`), `CMS_URL` is the CMS's address.
4. Deploy, then point the domain at the project.
5. In the CMS's environment set `PORTFOLIO_URL` to this site's address so
   publishing refreshes it.

## Where things are

```
src/app            routes: home, projects, articles, contact, preview, api/revalidate, sitemap, robots, feed
src/components     shared pieces; home/ holds the home page sections
src/lib/site.ts    site identity, navigation, skills, process steps, copy
src/lib/cms.ts     reading from the CMS
src/lib/seo.ts     metadata and structured data
src/app/globals.css  design tokens (colours, radii, type scale) and component styles
public/img         static images (avatar, client logos, backgrounds)
```
