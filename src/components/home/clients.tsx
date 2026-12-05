import Image from 'next/image'

import { clients } from '@/lib/site'

function LogoGroup({ hidden }: { hidden?: boolean }) {
  return (
    <ul className="marquee-group" aria-hidden={hidden}>
      {[...clients, ...clients].map((client, index) => (
        <li key={`${client.name}-${index}`} className="shrink-0">
          <Image
            src={client.src}
            alt={hidden ? '' : client.name}
            width={client.width}
            height={client.height}
            className="opacity-70 grayscale dark:invert"
          />
        </li>
      ))}
    </ul>
  )
}

/** "Worked with" logo strip that scrolls on its own. */
export function Clients() {
  return (
    <section className="column mt-[48px] md:mt-[100px]" aria-label="Clients I have worked with">
      <p className="t-13 text-center text-muted">Worked with:</p>
      <div className="marquee mt-[26px]">
        <div className="marquee-track">
          <LogoGroup />
          <LogoGroup hidden />
        </div>
      </div>
    </section>
  )
}
