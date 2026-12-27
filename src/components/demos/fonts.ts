import { Geist, Geist_Mono, Host_Grotesk, Instrument_Serif } from 'next/font/google'

/*
 * Brand fonts for the case-study demos only. They load with the demo code,
 * so pages without a demo don't download them.
 */

/** Rostro: Host Grotesk ExtraBold for display. */
export const hostGrotesk = Host_Grotesk({ subsets: ['latin'], weight: ['800'], display: 'swap' })

/** Rostro: Geist for everything else. */
export const geist = Geist({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' })

/** Teloa: Geist Mono for UI text. */
export const geistMono = Geist_Mono({ subsets: ['latin'], weight: ['400', '600', '700'], display: 'swap' })

/**
 * Teloa: a stand-in for its headline serif (Perfectly Nineties), whose licence
 * doesn't cover use outside Teloa's own site.
 */
export const serif = Instrument_Serif({ subsets: ['latin'], weight: ['400'], display: 'swap' })
