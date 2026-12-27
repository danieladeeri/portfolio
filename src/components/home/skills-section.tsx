import { SkillsAccordion } from './skills'

export function Skills({ heading = 'Skill Set' }: { heading?: string }) {
  return (
    <section id="services" className="column mt-[95px] md:mt-[100px]" aria-labelledby="services-title">
      <div className="text-center">
        <h2 id="services-title" className="t-50">
          {heading}
        </h2>
        <p className="t-17 mt-[17px] text-muted md:mt-2.5">
          Top 1% on{' '}
          <a href="https://contra.com/danieladeeri" target="_blank" rel="noopener noreferrer" className="text-blue underline decoration-1 underline-offset-[3px] hover:decoration-2">
            Contra
          </a>
        </p>
      </div>
      {/* on phones the list sits a little closer to the intro than on desktop */}
      <div className="text-inset max-md:-mt-[18px]">
        <SkillsAccordion />
      </div>
    </section>
  )
}
