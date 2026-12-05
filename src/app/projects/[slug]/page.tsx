import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Skills } from '@/components/home/skills-section'
import { JsonLd } from '@/components/json-ld'
import { ProjectCard } from '@/components/project-card'
import { ProjectView } from '@/components/project-view'
import { getProject, getProjects } from '@/lib/cms'
import { breadcrumbLd, graph, pageMetadata, projectLd } from '@/lib/seo'
import { copy } from '@/lib/site'

type Props = PageProps<'/projects/[slug]'>

// The page needs its content before it can show anything useful, so it renders
// in one piece rather than behind a loading placeholder. Published pages are
// prebuilt, so this costs nothing. Unknown slugs are turned away in src/proxy.ts.
export const instant = false

// Every published project is built ahead of time; new ones are built on first visit.
export async function generateStaticParams() {
  const projects = await getProjects()
  // The build needs at least one entry; with nothing published this placeholder just renders "not found".
  if (!projects.length) return [{ slug: '__none__' }]
  return projects.map((project) => ({ slug: project.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const project = await getProject(slug)
  if (!project) return { title: 'Project not found', robots: { index: false } }
  return pageMetadata({
    title: project.meta?.title || `${project.title} - Daniel Adeeri's Portfolio`,
    description: project.meta?.description || project.tagline,
    path: `/projects/${project.slug}`,
    image: project.meta?.image || project.cover,
    type: 'article',
    publishedTime: project.date,
    modifiedTime: project.updatedAt,
  })
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params
  const [project, all] = await Promise.all([getProject(slug), getProjects()])
  if (!project) notFound()
  const others = all.filter((item) => item.slug !== project.slug).slice(0, 3)

  return (
    <>
      <ProjectView project={project} />

      {others.length ? (
        <section className="column mt-[100px]" aria-labelledby="more-projects">
          <div className="text-center">
            <h2 id="more-projects" className="t-50">
              More projects
            </h2>
            <p className="t-17 mx-auto mt-6 max-w-[280px] text-muted">{copy.workIntro}</p>
          </div>
          <ul className="mt-[50px] flex flex-col gap-2.5">
            {others.map((item) => (
              <li key={item.slug}>
                <ProjectCard project={item} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Skills heading="Skill set" />

      <JsonLd
        data={graph(
          projectLd(project),
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Projects', path: '/projects' },
            { name: project.title, path: `/projects/${project.slug}` },
          ]),
        )}
      />
    </>
  )
}
