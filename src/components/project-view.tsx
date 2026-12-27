import { ArrowLink, BackLink } from '@/components/buttons'
import { CmsImage } from '@/components/cms-image'
import { Icon } from '@/components/icon'
import type { IconName } from '@/components/icon-paths'
import { Lanyard } from '@/components/lanyard'
import { Gallery, ProjectBlock } from '@/components/project-blocks'
import { RevealOnScroll } from '@/components/reveal-on-scroll'
import { RichText } from '@/components/rich-text'
import { shortDate, slugify } from '@/lib/format'
import { stillPath } from '@/lib/still'
import type { Project } from '@/lib/types'

function Fact({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[61px] items-center gap-3 rounded-[41px] bg-card py-[3px] pl-1.5 pr-7 md:min-h-[74px] md:gap-4 md:py-[9px] md:pl-2 md:pr-[30px]">
      <dt className="t-14 flex shrink-0 items-center gap-3 text-muted md:gap-4">
        <span className="grid size-[54px] shrink-0 place-items-center rounded-full bg-surface text-ink/30 md:size-14">
          <Icon name={icon} size={22} />
        </span>
        {label}
      </dt>
      <dd className="t-16 ml-auto max-w-[174px] text-balance py-[3px] text-right md:max-w-[301px] md:py-0">{children}</dd>
    </div>
  )
}

/**
 * The one template every case study uses, top to bottom:
 * badge (cover + facts) → title → summary → links → showcase → overview →
 * table of contents → sections. Anything a project leaves empty is skipped.
 *
 * Everything below the badge is marked `data-reveal` and fades in on scroll.
 */
export function ProjectView({ project }: { project: Project }) {
  const sections = (project.sections ?? [])
    .filter((section) => section.content?.length)
    .map((section) => ({ ...section, anchor: section.anchor || slugify(section.title) }))
  const overview = project.overview ?? []
  const links = project.links ?? []
  const showcase = project.showcase ?? []
  const artwork = project.hero?.url ? project.hero : project.cover

  return (
    <RevealOnScroll as="article">
      <header className="column pt-[90px] md:pt-[100px]">
        <div className="badge px-[6px] pb-[9px] pt-[28px] md:px-[9px] md:pt-[41px]">
          <Lanyard />
          <div className="overflow-hidden rounded-[30px] bg-card shadow-card md:rounded-inner md:px-[21px] md:py-[46px]">
            {/* the hero artwork is drawn 16:9 for this box; the card cover is cropped to fit it */}
            <div
              className={`relative overflow-hidden bg-surface md:rounded-[14px] ${
                project.hero?.url ? 'aspect-video' : 'aspect-[358/245] md:aspect-[483/270]'
              }`}
            >
              <CmsImage
                media={artwork}
                still={artwork ? stillPath(project.slug, artwork) : undefined}
                alt={`${project.title} cover`}
                fill
                sizes="(min-width: 40rem) 490px, 92vw"
                className="object-cover"
                priority
              />
            </div>
          </div>

          <dl className="mt-1.5 flex flex-col gap-1.5">
            <Fact icon="userCheck" label="Client">
              {project.client}
            </Fact>
            <Fact icon="stack" label="Category">
              {project.category}
            </Fact>
            {project.role ? (
              <Fact icon="identity" label="My role">
                {project.role}
              </Fact>
            ) : null}
            <Fact icon="calendar" label="Date">
              <time dateTime={project.date}>{shortDate(project.date)}</time>
            </Fact>
          </dl>

          {project.websiteUrl ? (
            <div className="flex justify-center pb-[7px] pt-[21px] md:pb-[14px] md:pt-[23px]">
              <ArrowLink href={project.websiteUrl}>Visit website</ArrowLink>
            </div>
          ) : (
            <div className="h-1.5" />
          )}
        </div>
      </header>

      <div className="column mt-[51px] md:mt-[80px]">
        <div className="text-inset-read" data-reveal="">
          <h1 className="t-50">{project.title}</h1>
          <RichText value={project.summary} variant="project" className="mt-[18px] md:mt-[30px]" />

          {links.length ? (
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              {links.map((link) => (
                <li key={link.url}>
                  <ArrowLink href={link.url} className="!text-[16px] text-blue">
                    {link.label}
                  </ArrowLink>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-[18px] md:mt-[30px]">
            <BackLink href="/projects">Back to projects</BackLink>
          </div>
        </div>

        {showcase.length ? (
          <div className="mt-[50px]">
            <Gallery images={showcase} eager />
          </div>
        ) : null}

        {overview.map((item) => (
          <section key={item.id ?? item.heading} className="text-inset-read mt-5 md:mt-[44px]" data-reveal="">
            <h2 className="t-26 text-ink">{item.heading}</h2>
            <RichText value={item.body} variant="project" className="mt-3" />
          </section>
        ))}

        {sections.length > 1 ? (
          <nav className="text-inset-read mt-5 md:mt-[44px]" aria-labelledby="project-activities" data-reveal="">
            <h2 id="project-activities" className="t-26">
              Project Activities
            </h2>
            <p className="t-13 mt-2 text-muted">Selecting an item scrolls to the section</p>
            <ul className="t-18 mt-5 flex list-disc flex-col gap-4 pl-5 marker:text-muted">
              {sections.map((section) => (
                <li key={section.anchor}>
                  <a href={`#${section.anchor}`} className="text-blue hover:underline">
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        {sections.map((section) => (
          <section key={section.anchor} id={section.anchor} className="mt-[50px] md:mt-[90px]" aria-labelledby={`${section.anchor}-title`}>
            <h2 id={`${section.anchor}-title`} className="t-26 text-inset-read" data-reveal="">
              {section.title}
            </h2>
            <div className="mt-4 flex flex-col gap-[30px]">
              {section.content.map((block, index) => (
                <div key={block.id ?? index} className={block.blockType === 'richText' ? 'text-inset-read' : undefined}>
                  <ProjectBlock block={block} context={`${project.title}: ${section.title}`} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </RevealOnScroll>
  )
}
