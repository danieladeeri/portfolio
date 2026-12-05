import type { EducationItem } from '@/lib/types'

/** Education and certificates, under a small decorative timeline of the years covered. */
export function Education({ items }: { items: EducationItem[] }) {
  const years = [...new Set(items.map((item) => item.year))].sort((a, b) => b - a)
  const recent = years.slice(0, 2)
  const oldest = recent[recent.length - 1] ?? 2024
  const earlier = [1, 2, 3].map((n) => oldest - n)

  return (
    <section id="experience" className="column mt-[65px] md:mt-[105px]" aria-labelledby="education-title">
      <div className="mx-auto max-w-[490px] text-inset">
        <h2 id="education-title" className="t-38">
          Education & Certs.
        </h2>
        <p className="t-17 mt-[15px] text-muted md:mt-2.5">My recent academic & professional achievements</p>

        <div
          className="relative mt-[50px] flex items-end gap-7 overflow-hidden [mask-image:linear-gradient(90deg,#000_70%,transparent)]"
          aria-hidden
        >
          <span className="absolute left-2 right-0 top-[6px] h-px bg-line" />
          {recent.map((year) => (
            <span key={year} className="relative flex flex-col gap-2">
              <span className="size-3.5 rounded-full bg-dark" />
              <span className="t-38">{year}</span>
            </span>
          ))}
          {earlier.map((year) => (
            <span key={year} className="relative flex flex-col gap-2 pr-8 text-[#cacaca] last:pr-0">
              <span className="mt-0.5 size-2.5 rounded-full bg-[#cacaca]" />
              <span className="t-18 pb-[9px]">{year}</span>
            </span>
          ))}
        </div>

        <ul className="mt-[37px] md:mt-[64px]">
          {items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_56px] items-start gap-2.5 border-t border-line py-[25px] md:min-h-[99px] md:grid-cols-[192px_1fr_99px] md:py-6"
            >
              <h3 className="t-16">{item.title}</h3>
              <p className="t-14 text-right">{item.institution}</p>
              <p className="t-14 text-right text-muted">{item.year}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
