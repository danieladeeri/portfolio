/**
 * Everything about the site that is not managed in the CMS: identity, links,
 * and the fixed copy of the home page sections.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://danieladeeri.com').replace(/\/$/, '')

export const site = {
  name: 'Daniel Adeeri',
  fullName: 'Daniel Adeeri, PMP®',
  role: 'Design, Engineering & Products',
  title: 'Daniel Adeeri, PMP® | Design, Engineering & Products',
  /** Shown under the name in search results, link previews and AI answers. */
  description:
    'Daniel Adeeri, PMP® is a product designer and engineer. I design and build apps, websites, brands and motion from 0 to 1, and train and evaluate AI models.',
  jobTitle: 'Product Designer & Engineer',
  email: 'hello@danieladeeri.com',
  phone: '+234 703 5458 694',
  whatsapp: 'https://wa.me/2347035458694',
  twitterHandle: '@danieladeeri',
  locale: 'en',
} as const

export const socials = [
  { name: 'Contra', href: 'https://contra.com/danieladeeri', icon: '/img/social-contra.png' },
  { name: 'X', href: 'https://x.com/danieladeeri', icon: '/img/social-x.svg' },
  { name: 'Dribbble', href: 'https://dribbble.com/danieladeeri', icon: '/img/social-dribbble.svg' },
  { name: 'Behance', href: 'https://behance.net/danieladeeri', icon: '/img/social-behance.png' },
] as const

export const navLinks = [
  { label: 'Projects', href: '/projects' },
  { label: 'Skill set', href: '/#services' },
  { label: 'Articles', href: '/articles' },
] as const

export const clients = [
  { name: 'Taste', src: '/img/clients/taste.png', width: 68, height: 15 },
  { name: 'Contra Labs', src: '/img/clients/contra-labs.png', width: 80, height: 10 },
  { name: 'GTCO', src: '/img/clients/gtco.png', width: 27, height: 27 },
  { name: 'Access', src: '/img/clients/access.png', width: 76, height: 19 },
  { name: 'bem', src: '/img/clients/bem.png', width: 77, height: 20 },
] as const

export type SkillIcon =
  | 'devices'
  | 'layout'
  | 'braces'
  | 'identity'
  | 'bezier'
  | 'spiral'
  | 'handshake'
  | 'pen'
  | 'kanban'

export const skills: { title: string; description: string; icon: SkillIcon }[] = [
  {
    icon: 'devices',
    title: 'Mobile & Web App Design + Build',
    description:
      'From user flows and interface design to a working product in code. I design and build mobile and web apps that are easy to use and solve real problems.',
  },
  {
    icon: 'layout',
    title: 'Web & Landing Page Design + Build',
    description:
      'Websites and landing pages designed around one clear goal, whether that is sign-ups, sales or trust, with a layout and story that guide visitors to it.',
  },
  {
    icon: 'braces',
    title: 'Website Development',
    description:
      'Building websites in code or no-code that load fast, work on every device and are easy for your team to update without a developer.',
  },
  {
    icon: 'identity',
    title: 'Brand Identity & Strategy',
    description:
      'Defining what a brand stands for and how it looks: strategy, personality, logo, typography and guidelines that help it stand out and connect with its audience.',
  },
  {
    icon: 'bezier',
    title: 'Graphic Design',
    description:
      'Marketing graphics, ads, social posts, packaging and branded products that stay on brand and get the message across at a glance.',
  },
  {
    icon: 'spiral',
    title: 'Motion Design & Video Editing',
    description:
      'Launch and explainer videos, ads, brand stories, animated logos and illustrations, UGC edits, and UI and web animations that bring products and brands to life.',
  },
  {
    icon: 'handshake',
    title: 'Team & Design Management',
    description:
      'Leading designers and engineers from brief to launch, keeping design and build in step and product decisions tied to business goals.',
  },
  {
    icon: 'pen',
    title: 'Prompt Engineering & AI Training',
    description:
      'Writing structured prompts, and evaluating and training AI models with leading AI labs so they produce accurate, reliable, high-quality outputs.',
  },
  {
    icon: 'kanban',
    title: 'Project Management',
    description:
      'Taking projects from idea to delivery: planning the work, coordinating the team and keeping everything on scope and on time.',
  },
]

export const processSteps = [
  { title: 'Discovery', description: 'Project goals, ideas, and scope are verified to ensure alignment.' },
  {
    title: 'Strategy & Concept',
    description: 'Structured plan, direction, or workflow tailored to the needs are developed.',
  },
  { title: 'Execution & Iteration', description: 'Concept or Idea is brought to life.' },
  {
    title: 'Ship',
    description: 'Seamless hand-off with necessary documentation, guidance, and post-implementation support.',
  },
] as const

export const copy = {
  heroHeadline: 'I design and build products, brands & digital experiences that deliver real results.',
  heroBody:
    "I've led product work and development teams. I collaborate with AI labs to train and evaluate AI models, outputs, and systems for design and other real-world use cases. I also write and talk about emerging tech.",
  workIntro: 'Check out some of my favorite & most recent projects.',
  articlesIntro:
    'Where I share my ideas, updates, insights, and perspective on technology, design, AI, creativity, and growth.',
  newsletterIntro:
    'Discover insights, updates, and my perspective on technology, design, AI, creativity, and growth straight to your inbox.',
  contactIntro: 'Fill out the form with your enquiries, or reach out directly. I’ll respond within 6 hours.',
} as const

/** Life outside work, for the "Off the clock" section of the home page. */
export const creatorLinks = [
  { name: 'Instagram', handle: '@danieladeeri', href: 'https://www.instagram.com/danieladeeri', icon: 'instagram' },
  { name: 'TikTok', handle: '@danieladeeri', href: 'https://www.tiktok.com/@danieladeeri', icon: 'tiktok' },
] as const

/** New countries visited since December 2025, in the order they were added; `flag` is the file in /img/flags. */
export const countries = [
  { name: 'Singapore', flag: 'sg' },
  { name: 'Malaysia', flag: 'my' },
  { name: 'Dubai, UAE', flag: 'ae' },
  { name: 'Thailand', flag: 'th' },
  { name: 'Indonesia', flag: 'id' },
  { name: 'Vietnam', flag: 'vn' },
  { name: 'Ghana', flag: 'gh' },
  { name: 'Rwanda', flag: 'rw' },
  { name: 'Qatar', flag: 'qa' },
  { name: 'Kenya', flag: 'ke' },
  { name: 'Togo', flag: 'tg' },
  { name: 'Benin Republic', flag: 'bj' },
] as const

/** Every public profile, so search engines and AI tools can tell they all belong to the same person. */
export const profiles = [
  ...socials,
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/danieladeeri' },
  { name: 'GitHub', href: 'https://github.com/danieladeeri' },
  ...creatorLinks,
].map(({ name, href }) => ({ name, href }))
