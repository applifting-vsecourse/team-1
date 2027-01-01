import type { CSSProperties } from "react"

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
  const participantShare = share(confirmed)
  const teamShare = share(occupied) - participantShare
  const style =
    teamShare > 0
      ? ({
          "--capacity-team-start": `${100 - teamShare}%`,
          "--capacity-separator":
            participantShare > 0 ? `min(1px, ${participantShare / 2}%)` : "0px",
        } as CSSProperties)
      : undefined
  return (
    <Progress
      value={share(occupied)}
      aria-label={label}
      aria-valuetext={`${occupied} / ${capacity}`}
      style={style}
      className={cn(
        "motion-safe:[&_[data-slot=progress-indicator]]:duration-[600ms]",
        occupied > capacity && "[&_[data-slot=progress-indicator]]:bg-destructive",
        // Full is a plain teal bar and over the limit a red one (D-358); the team segment shows below.
        teamShare > 0 &&
          occupied < capacity &&
          "[&_[data-slot=progress-indicator]]:bg-[linear-gradient(to_right,currentColor_calc(var(--capacity-team-start)_-_var(--capacity-separator)),var(--color-accent)_calc(var(--capacity-team-start)_-_var(--capacity-separator))_var(--capacity-team-start),var(--color-status-attention)_var(--capacity-team-start))]",
        occupied > capacity ? "text-destructive" : "text-primary",
        className,
      )}
    />
  )
}
