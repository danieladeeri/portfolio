import { Newsletter } from '@/components/newsletter'
import { ArticlesBlock } from '@/components/home/articles-block'
import { Clients } from '@/components/home/clients'
import { Cta } from '@/components/home/cta'
import { Education } from '@/components/home/education'
import { Experience } from '@/components/home/experience'
import { GithubActivity } from '@/components/home/github-activity'
import { Hero } from '@/components/home/hero'
import { OffTheClock } from '@/components/home/off-the-clock'
import { Process } from '@/components/home/process'
import { Skills } from '@/components/home/skills-section'
import { Testimonials } from '@/components/home/testimonials'
import { Work } from '@/components/home/work'
import { JsonLd } from '@/components/json-ld'
import { Reveal } from '@/components/reveal'
import { getArticles, getEducation, getProjects, getTestimonials } from '@/lib/cms'
import { GITHUB_USER, getContributions } from '@/lib/github'
import { toRows } from '@/lib/rows'
import { graph, profilePageLd } from '@/lib/seo'

export default async function HomePage() {
  const [projects, articles, testimonials, education, contributions] = await Promise.all([
    getProjects(),
    getArticles(),
    getTestimonials(),
    getEducation(),
    getContributions(),
  ])

  return (
    <>
      <Hero />
      {contributions ? <GithubActivity days={contributions} user={GITHUB_USER} /> : null}
      <Clients />
      <Work projects={projects} />
      <Reveal>
        <Skills />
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
        <OffTheClock />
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
      <JsonLd data={graph(profilePageLd(education))} />
    </>
  )
}
