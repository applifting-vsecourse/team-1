import { formatDate, formatTime } from "@/lib/date"

export function EmailAttemptTime({ time }: { time: string }) {
  return (
    <time
      dateTime={time}
      className="text-muted-foreground"
    >
      {formatDate(time)} · {formatTime(time)}
    </time>
  )
}
