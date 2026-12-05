import Image from 'next/image'

import { socials } from '@/lib/site'

/** Social profile icons: bare in the hero badge, in soft circles in the footer. */
export function SocialLinks({ variant }: { variant: 'bare' | 'circles' }) {
  return (
    <ul className={`flex items-center ${variant === 'bare' ? 'gap-2.5' : 'gap-1.5'}`}>
      {socials.map((social) => (
        <li key={social.name}>
          <a
            href={social.href}
            target="_blank"
            rel="me noopener noreferrer"
            aria-label={`${social.name} profile`}
            className={
              variant === 'bare'
                ? 'grid size-[22px] place-items-center opacity-40 transition-opacity hover:opacity-100'
                : 'grid size-[34px] place-items-center rounded-full bg-surface transition-transform hover:scale-110 [&>img]:opacity-40 hover:[&>img]:opacity-100'
            }
          >
            <Image src={social.icon} alt="" width={variant === 'bare' ? 21 : 18} height={variant === 'bare' ? 21 : 18} unoptimized className="dark:invert" />
          </a>
        </li>
      ))}
    </ul>
  )
}
