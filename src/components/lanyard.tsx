/** The strap, clip and slot that make a card look like a conference badge. */
export function Lanyard() {
  return (
    <>
      <span className="lanyard-slot" aria-hidden />
      <span className="lanyard" aria-hidden>
        <span className="lanyard-strap" />
        <span className="lanyard-clip" />
        <span className="lanyard-link" />
      </span>
    </>
  )
}
