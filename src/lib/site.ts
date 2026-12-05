/**
 * Everything about the site that is not managed in the CMS: identity, links,
 * and the fixed copy of the home page sections.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://danieladeeri.com').replace(/\/$/, '')

export const site = {
  name: 'Daniel Adeeri',
  fullName: 'Daniel Adeeri, PMP®',
  role: 'Design, Engineering, Product & AI',
  shortRole: 'Design, Product & AI',
  title: 'Daniel Adeeri, PMP® | Design, Product, & AI',
  description:
    'I design and build products, brands and digital experiences from 0 to 1. I do my best work in Product, web, brand, motion design, team & product leadership, AI training and evaluation.',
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
  { name: 'Client', src: '/img/clients/client-6.png', width: 118, height: 25 },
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
    description: 'Designing & building digital products that are usable and solve problems.',
  },
  {
    icon: 'layout',
    title: 'Web & Landing Page Design + Build',
    description:
      'Designing & building websites that meet their goals and prioritizes functionality, usability and an overall seamless experience.',
  },
  {
    icon: 'braces',
    title: 'Website Development',
    description:
      'Building functional, code or no code websites that are easy to manage and optimized for performance across devices.',
  },
  {
    icon: 'identity',
    title: 'Brand Identity & Strategy',
    description: 'Designing brands that stand out and resonate with their audience.',
  },
  {
    icon: 'bezier',
    title: 'Graphic Design',
    description:
      'With a strong passion for visual communication, I deliver high-quality and captivating marketing, Ads, packaging, and branded product designs that work.',
  },
  {
    icon: 'spiral',
    title: 'Motion Design & Video Editing',
    description:
      'From Brand storytelling, Marketing Ads, Animated Illustrations, Explainers & Launch Videos, Animated Logos, UGC videos, to UI/Web Animations.',
  },
  {
    icon: 'handshake',
    title: 'Team & Design Management',
    description:
      'Strategic coordination and control of teams, the design and product development process, decisions to meet business objectives and requirements.',
  },
  {
    icon: 'pen',
    title: 'Prompt Engineering & AI Training',
    description:
      'Crafting structured and effective AI prompts. Evaluating & training AI models and systems to produce high-quality outputs and deliver reliable results in collaboration with leading AI labs.',
  },
  {
    icon: 'kanban',
    title: 'Project Management',
    description:
      'From ideation to delivery, I streamline workflows, processes, coordinate teams, and ensure timely execution.',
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
    "I've led product and development teams to ship from 0 to 1 and scale existing systems. I collaborate with AI labs to train and evaluate AI models, outputs, and systems for design and other real-world use cases, drawing on my human expertise. I also write and talk about emerging tech.",
  workIntro: 'Check out some of my favorite & most recent projects.',
  articlesIntro:
    'Where I share my ideas, updates, insights, and perspective on technology, design, AI, creativity, and growth.',
  newsletterIntro:
    'Discover insights, updates, and my perspective on technology, design, AI, creativity, and growth straight to your inbox.',
  contactIntro: 'Fill out the form with your enquiries, or reach out directly. I’ll respond within 6 hours.',
} as const
