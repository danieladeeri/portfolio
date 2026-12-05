'use client'

/** Shown when a page fails to load, for example if the CMS is unreachable. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="column pt-[140px] text-center">
      <h1 className="t-38">Something went wrong</h1>
      <p className="t-17 mt-4 text-muted">This page could not be loaded just now. Please try again.</p>
      <button type="button" onClick={reset} className="btn btn-dark t-17 mt-10 px-8">
        Try again
      </button>
    </section>
  )
}
