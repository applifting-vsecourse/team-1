// The counts remain visible for rooms with more beds than can usefully fit as dots.
export function NightlyBedDots({ beds, occupied }: { beds: number; occupied: number }) {
  if (beds > 16) return null
  return (
    <span
      aria-hidden
      className="flex flex-wrap gap-1"
    >
      {Array.from({ length: beds }, (_, index) => (
        <span
          key={index}
          className={
            index < occupied
              ? "size-2 rounded-full bg-foreground"
              : "size-2 rounded-full border border-muted-foreground"
          }
        />
      ))}
    </span>
  )
}
