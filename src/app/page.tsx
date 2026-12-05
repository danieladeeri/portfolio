import { Newsletter } from '@/components/newsletter'
import { ArticlesBlock } from '@/components/home/articles-block'
import { Clients } from '@/components/home/clients'
import { Cta } from '@/components/home/cta'
import { Education } from '@/components/home/education'
import { Experience } from '@/components/home/experience'
import { Hero } from '@/components/home/hero'
import { Process } from '@/components/home/process'
import { Skills } from '@/components/home/skills-section'
import { Testimonials } from '@/components/home/testimonials'
import { Work } from '@/components/home/work'
import { Reveal } from '@/components/reveal'
import { getArticles, getEducation, getProjects, getTestimonials } from '@/lib/cms'
import { toRows } from '@/lib/rows'

export default async function HomePage() {
  const [projects, articles, testimonials, education] = await Promise.all([
    getProjects(),
    getArticles(),
    getTestimonials(),
    getEducation(),
  ])

  return (
    <>
      <Hero />
      <Clients />
      <Work projects={projects} />
      <Reveal>
        <Skills tight />
      </Reveal>
      <Reveal>
        <Process />
      </Reveal>
      <Reveal>
        <Education items={education} />
      </Reveal>
      <Reveal>
        <Experience />
      </Reveal>
      <Reveal>
        <Testimonials items={testimonials} />
      </Reveal>
      <Reveal>
        <Cta />
      </Reveal>
      <Reveal>
        <ArticlesBlock rows={toRows(articles.slice(0, 5))} heading="Articles" />
      </Reveal>
      <Newsletter />
    </>
  )
}
