import { ProjectCard } from '@/components/project-card'
import { WorkRevamp } from '@/components/work-revamp'
import type { ProjectSummary } from '@/lib/types'

/**
 * Selected projects. The cards stick and stack over each other as you scroll,
 * followed by the revamp illustration saying more case studies are coming.
 * With nothing published, the illustration stands in for the cards.
 */
export function Work({ projects }: { projects: ProjectSummary[] }) {
  if (!projects.length) {
    return (
      <section id="work" className="column mt-[76px] md:mt-[113px]" aria-labelledby="work-title">
        <div className="text-center">
          <h2 id="work-title" className="t-50">
            My work
          </h2>
          <p className="t-17 mx-auto mt-6 max-w-[380px] text-balance text-muted">
            My portfolio is currently being revamped. New case studies are on the way.
          </p>
        </div>
        <div className="mt-[50px]">
          <WorkRevamp />
        </div>
      </section>
    )
  }

  return (
    <section id="work" className="column mt-[76px] md:mt-[113px]" aria-labelledby="work-title">
      <div className="text-center">
        <h2 id="work-title" className="t-50">
          My work
        </h2>
        <p className="t-17 mt-6 text-muted">
          A few selected works. More projects on{' '}
          <a href="https://contra.com/danieladeeri" target="_blank" rel="noopener noreferrer" className="text-blue hover:underline">
            Contra
          </a>
        </p>
      </div>
      <ul className="project-stack mt-[50px]">
        {projects.map((project, index) => (
          <li key={project.slug}>
            <ProjectCard project={project} priority={index === 0} />
          </li>
        ))}
      </ul>
      <div className="mt-[76px] md:mt-[100px]">
        <WorkRevamp afterProjects />
      </div>
    </section>
  )
}
