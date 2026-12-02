import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

export function CapacityProgress({
  confirmed,
  capacity,
  label,
  className,
}: {
  confirmed: number
  capacity: number
  label: string
  className?: string
}) {
  const value =
    capacity > 0
      ? Math.max(0, Math.min(100, (confirmed / capacity) * 100))
      : confirmed > 0
        ? 100
        : 0
  return (
    <Progress
      value={value}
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
