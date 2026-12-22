import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

export function CapacityProgress({
  confirmed,
  capacity,
  label,
  className,
  team = 0,
}: {
  confirmed: number
  capacity: number
  label: string
  className?: string
  /** Beds of the organizing team, drawn as a second segment after the participants. */
  team?: number
}) {
  const share = (count: number) =>
    capacity > 0 ? Math.max(0, Math.min(100, (count / capacity) * 100)) : count > 0 ? 100 : 0
  const occupied = confirmed + team
  if (team > 0) {
    const participants = share(confirmed)
    const teamShare = Math.min(share(occupied) - participants, 100 - participants)
    return (
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(share(occupied))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${occupied} / ${capacity}`}
        className={cn("flex h-2 w-full overflow-hidden rounded-full bg-accent", className)}
      >
        <div
          className={cn("h-full bg-primary", occupied > capacity && "bg-destructive")}
          style={{ width: `${participants}%` }}
        />
        <div
          className="h-full bg-status-attention"
          style={{ width: `${teamShare}%` }}
        />
      </div>
    )
  }
  return (
    <Progress
      value={share(confirmed)}
      aria-label={label}
      aria-valuetext={`${confirmed} / ${capacity}`}
      className={cn(
        "motion-safe:[&_[data-slot=progress-indicator]]:duration-[600ms]",
        confirmed > capacity && "[&_[data-slot=progress-indicator]]:bg-destructive",
        className,
      )}
    />
  )
}
