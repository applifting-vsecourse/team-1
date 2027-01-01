import { formatDate } from "@/lib/date"

// The API provides Prague wall time without a timezone conversion.
export function StayChangeTime({ at }: { at: string }) {
  return (
    <time
      dateTime={at}
      className="flex flex-wrap items-baseline gap-x-2 tabular-nums"
    >
      <span>{formatDate(at.slice(0, 10))}</span>
      <span className="font-semibold">{at.slice(11)}</span>
    </time>
  )
}
