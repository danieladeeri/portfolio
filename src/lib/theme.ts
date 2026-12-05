/** The two colour themes. Dark is the default; a visitor's choice of light is remembered. */
export type Theme = 'dark' | 'light'

/** localStorage key that holds the visitor's choice */
export const THEME_KEY = 'theme'

/** page colours, also used for the browser's toolbar (theme-color) */
export const THEME_COLORS: Record<Theme, string> = { dark: '#0e0e0e', light: '#ffffff' }

/** Inline in <head>, so it runs before the first paint. */
export const themeScript = `(function(){var d=document.documentElement;d.classList.add('js');try{if(localStorage.getItem('${THEME_KEY}')==='light')d.dataset.theme='light'}catch(e){}})()`
