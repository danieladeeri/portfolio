'use client'

import { useEffect, useSyncExternalStore } from 'react'

import { THEME_COLORS, THEME_KEY, type Theme } from '@/lib/theme'

import { Icon } from './icon'

/*
 * The theme lives on <html data-theme>: no attribute means dark (the default),
 * "light" means light. The script in the layout sets it before the first
 * paint, so this button only reads it and flips it.
 */

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
const current = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
const onServer = (): Theme => 'dark'

const apply = (theme: Theme) => {
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // private mode or storage blocked: the choice lasts until the page closes
  }
}

/** Sun/moon button in the navigation that switches between dark and light. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, current, onServer)

  // keep the browser's toolbar colour in step with the page
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  }, [theme])

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // a soft cross-fade where the browser supports it, an instant switch elsewhere
    if (!calm && document.startViewTransition) document.startViewTransition(() => apply(next))
    else apply(next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="nav-link grid cursor-pointer place-items-center"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
    </button>
  )
}
