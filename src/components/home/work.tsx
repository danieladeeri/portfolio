import { ProjectCard } from '@/components/project-card'
import type { ProjectSummary } from '@/lib/types'

/** Selected projects. The cards stick and stack over each other as you scroll. */
export function Work({ projects }: { projects: ProjectSummary[] }) {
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
    </section>
  )
}
