/** Decorative M28 feedback. Only a successful placement issues a new sequence. */
export function PlacementMark({ sequence }: { sequence?: number }) {
  return sequence ? (
    <span
      key={sequence}
      aria-hidden="true"
      className="placement-mark"
    >
      <span />
    </span>
  ) : null
}
