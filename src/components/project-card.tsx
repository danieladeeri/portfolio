import Link from 'next/link'

import { stillPath } from '@/lib/still'
import type { ProjectSummary } from '@/lib/types'

import { CmsImage } from './cms-image'
import { Icon } from './icon'

/** Cover card for a project. The whole card is one link. */
export function ProjectCard({ project, priority }: { project: ProjectSummary; priority?: boolean }) {
  return (
    <Link href={`/projects/${project.slug}`} className="project-card">
      <CmsImage
        media={project.cover}
        alt={`${project.title} cover`}
        fill
        still={project.cover ? stillPath(project.slug, project.cover) : undefined}
        sizes="(min-width: 40rem) 550px, 100vw"
        className="project-card-cover"
        priority={priority}
      />
      <span className="project-card-bar">
        <span className="project-card-logo" style={{ background: project.logoBackground || '#ffffff' }}>
          {project.logo?.url ? (
            <CmsImage media={project.logo} alt="" sizes="36px" className="size-9 object-contain" />
          ) : (
            <span className="t-22 text-[#171717]" aria-hidden>
              {project.title.charAt(0)}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="t-18 block truncate">{project.title}</span>
          <span className="t-14 block text-white/90">{project.tagline}</span>
        </span>
        <span className="project-card-go">
          <Icon name="arrowUpRight" size={12} />
        </span>
      </span>
    </Link>
  )
}
