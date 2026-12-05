import { SkillsAccordion } from './skills'

export function Skills({ heading = 'Skill Set', tight = false }: { heading?: string; tight?: boolean }) {
  return (
    <section id="services" className="column mt-[95px] md:mt-[100px]" aria-labelledby="services-title">
      <div className="text-center">
        <h2 id="services-title" className="t-50">
          {heading}
        </h2>
        <p className="t-17 mt-[17px] text-muted md:mt-2.5">
          Generalist & Top 1% on{' '}
          <a href="https://contra.com/danieladeeri" target="_blank" rel="noopener noreferrer" className="text-blue hover:underline">
            Contra
          </a>
        </p>
      </div>
      {/* on the phone home page the list sits directly under the intro */}
      <div className={`text-inset ${tight ? 'max-md:-mt-[50px]' : 'max-md:-mt-[10px]'}`}>
        <SkillsAccordion />
      </div>
    </section>
  )
}
