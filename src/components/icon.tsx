import { iconPaths, type IconName } from './icon-paths'

type Props = { name: IconName; size?: number; className?: string; title?: string }

/** Inline SVG icon that takes its colour from the surrounding text. */
export function Icon({ name, size = 16, className, title }: Props) {
  const icon = iconPaths[name]
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={icon.viewBox}
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      style={{ flexShrink: 0 }}
    >
      <path d={icon.d} />
    </svg>
  )
}
