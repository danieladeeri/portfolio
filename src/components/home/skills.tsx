'use client'

import { useId, useState } from 'react'

import { Icon } from '@/components/icon'
import { skills } from '@/lib/site'

/** Accordion of services. Answers stay in the HTML when closed, so they are still indexed. */
export function SkillsAccordion() {
  const [open, setOpen] = useState<number | null>(null)
  const id = useId()

  return (
    <ul className="mx-auto mt-[50px] max-w-[450px]">
      {skills.map((skill, index) => {
        const isOpen = open === index
        return (
          <li key={skill.title} className="skill" data-open={isOpen}>
            <h3>
              <button
                type="button"
                className="skill-trigger t-22"
                aria-expanded={isOpen}
                aria-controls={`${id}-${index}`}
                onClick={() => setOpen(isOpen ? null : index)}
              >
                <Icon name={skill.icon} size={24} />
                <span>{skill.title}</span>
                <Icon name="plus" size={18} className="skill-plus" />
              </button>
            </h3>
            <div id={`${id}-${index}`} className="skill-panel" role="region" aria-label={skill.title} inert={!isOpen}>
              <div>
                <p className="t-16 pb-[27px] pr-10 text-muted">{skill.description}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
