import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"

/** "48 / 50" with its bar; over the beds the bar is red and the figure gets the triangle. */
export function FilledBeds({
  label,
  confirmed,
  capacity,
  team = 0,
}: {
  label: string
  confirmed: number
  capacity: number
  /** Beds of the organizing team, drawn in their own colour. */
  team?: number
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <CapacityProgress
        confirmed={confirmed}
        team={team}
        capacity={capacity}
        label={label}
        className="min-w-0 flex-1 lg:max-w-30"
      />
      <span className="flex shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap tabular-nums">
        {confirmed + team} / {capacity}
        <OverCapacityTooltip excess={confirmed + team - capacity} />
      </span>
    </span>
  )
}
