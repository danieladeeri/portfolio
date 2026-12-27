import type { Metadata } from 'next'

import { JsonLd } from '@/components/json-ld'
import { ProjectCard } from '@/components/project-card'
import { WorkRevamp } from '@/components/work-revamp'
import { getProjects } from '@/lib/cms'
import { absoluteUrl, breadcrumbLd, graph, pageMetadata } from '@/lib/seo'
import { copy } from '@/lib/site'

export const metadata: Metadata = pageMetadata({
  title: 'Product design & engineering case studies | Daniel Adeeri',
  description:
    'Case studies by Daniel Adeeri, product designer and engineer: apps, websites, AI and brands, covering the problem, the decisions and the shipped result.',
  path: '/projects',
})

export default async function ProjectsPage() {
  const projects = await getProjects()

  return (
    <>
      <section className="column pt-[60px] md:pt-[110px]" aria-labelledby="projects-title">
        <div className="text-center">
          <h1 id="projects-title" className="t-50">
            My work
          </h1>
          {projects.length ? (
            <p className="t-17 mx-auto mt-[18px] max-w-[280px] text-muted md:mt-6">{copy.workIntro}</p>
          ) : (
            <p className="t-17 mx-auto mt-[18px] max-w-[380px] text-balance text-muted md:mt-6">
              My portfolio is currently being revamped. New case studies are on the way.
            </p>
          )}
        </div>
        {projects.length ? (
          <>
            <ul className="mt-10 flex flex-col gap-2.5 md:mt-[50px]">
              {projects.map((project, index) => (
                <li key={project.slug}>
                  <ProjectCard project={project} priority={index === 0} />
                </li>
              ))}
            </ul>
            <div className="mt-[76px] md:mt-[100px]">
              <WorkRevamp afterProjects />
            </div>
          </>
        ) : (
          <div className="mt-10 md:mt-[50px]">
            <WorkRevamp />
          </div>
        )}
      </section>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Projects', path: '/projects' },
          ]),
          {
            '@type': 'CollectionPage',
            '@id': `${absoluteUrl('/projects')}#collection`,
            url: absoluteUrl('/projects'),
            name: 'Projects',
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: projects.map((project, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                url: absoluteUrl(`/projects/${project.slug}`),
                name: project.title,
              })),
            },
          },
        )}
      />
    </>
  )
}
