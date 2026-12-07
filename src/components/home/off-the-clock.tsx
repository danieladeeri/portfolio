import Image from 'next/image'

import { Icon } from '@/components/icon'
import type { IconName } from '@/components/icon-paths'
import { countries, creatorLinks } from '@/lib/site'

function Tile({ icon, title, text, dark }: { icon: IconName; title: string; text: string; dark?: boolean }) {
  return (
    <div
      className={`flex min-h-[200px] flex-col justify-between rounded-inner p-6 md:min-h-[250px] md:p-10 ${
        dark ? 'border border-transparent bg-dark text-white' : 'border border-line'
      }`}
    >
      <Icon name={icon} size={30} />
      <div>
        <h3 className="t-22">{title}</h3>
        <p className={`t-14 mt-2 text-balance ${dark ? 'text-white/60' : 'text-muted'}`}>{text}</p>
      </div>
    </div>
  )
}

/** Life outside work: swimming, travelling as a digital nomad, and the countries visited so far. */
export function OffTheClock() {
  return (
    <section id="life" className="column mt-[65px] md:mt-[105px]" aria-labelledby="life-title">
      <div className="text-inset">
        <h2 id="life-title" className="t-38">
          Off the clock
        </h2>
        <p className="t-17 mt-[15px] text-muted md:mt-2.5">What I love doing when I&apos;m not designing or building.</p>
      </div>

      <div className="mt-[30px] grid grid-cols-2 gap-1">
        <Tile icon="swim" title="Swimming" text="My favourite thing to do." />
        <Tile icon="airplane" title="Digital nomad" text="I work remotely while I travel." dark />
      </div>

      <div className="mt-1 rounded-inner border border-line px-6 py-9 md:px-10 md:py-11">
        <div className="flex items-center gap-2.5">
          <p className="t-stat">{countries.length}</p>
          <p className="text-[11px] leading-[1.3] md:text-[14px]">
            <span className="block text-muted">New countries visited</span>
            <span className="block">since December 2025</span>
          </p>
        </div>
        <ul className="mt-7 flex flex-wrap gap-1.5" aria-label="Countries visited">
          {countries.map((country) => (
            <li key={country.flag} className="t-14 flex items-center gap-2 rounded-full bg-surface py-1.5 pl-2 pr-3.5">
              <Image
                src={`/img/flags/${country.flag}.svg`}
                alt=""
                width={21}
                height={14}
                unoptimized
                className="h-3.5 w-[21px] rounded-[3px] object-cover shadow-[0_0_0_1px_var(--color-line)]"
              />
              {country.name}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-1 flex flex-col gap-6 rounded-inner bg-dark p-6 text-white md:flex-row md:items-end md:justify-between md:p-10">
        <div>
          <h3 className="t-22">Travel creator</h3>
          <p className="t-14 mt-2 max-w-[240px] text-white/60">I share my trips on Instagram and TikTok.</p>
        </div>
        <ul className="flex shrink-0 flex-wrap gap-2">
          {creatorLinks.map((link) => (
            <li key={link.name}>
              <a
                href={link.href}
                target="_blank"
                rel="me noopener noreferrer"
                aria-label={`${link.name}: ${link.handle}`}
                className="t-14 flex items-center gap-2 rounded-full bg-white/10 py-2.5 pl-3.5 pr-4 transition-colors hover:bg-white/20"
              >
                <Icon name={link.icon} size={18} />
                {link.handle}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
