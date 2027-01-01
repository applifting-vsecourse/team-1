import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

export const amountClass = "text-2xl/8 font-bold tabular-nums [overflow-wrap:anywhere]"

/** One cell of a metrics card: icon tile, label and what is below it. */
export function Metric({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-start gap-5 px-4 pt-5 pb-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
        <Icon
          aria-hidden
          className="size-5"
        />
      </span>
      <div className="flex min-w-0 flex-col gap-1 pt-3">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="flex min-w-0 flex-col gap-1">{children}</dd>
      </div>
    </div>
  )
}
