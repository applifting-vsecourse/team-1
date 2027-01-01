/** The hour rules across the days and the sticky column of hour labels. */
export function ProgramHourLines({
  hours,
  line,
}: {
  hours: number[]
  line: (minutes: number) => number
}) {
  return (
    <>
      {hours.map((hour) => (
        <div
          key={hour}
          aria-hidden
          className="pointer-events-none col-span-full border-t border-border"
          style={{ gridRow: line(hour * 60) }}
        />
      ))}
      <div
        aria-hidden
        className="sticky left-0 z-10 col-start-1 bg-card"
        style={{ gridRow: "1 / -1" }}
      />
      {hours.map((hour) => (
        <span
          key={hour}
          aria-hidden
          className="sticky left-0 z-20 col-start-1 self-start bg-card pr-2 text-right text-xs font-medium text-muted-foreground tabular-nums"
          style={{ gridRow: line(hour * 60) }}
        >
          {String(hour).padStart(2, "0")}:00
        </span>
      ))}
    </>
  )
}
