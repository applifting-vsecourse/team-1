import type { ReactNode } from "react"

/** One label and its value inside an opened row: stacked on a phone, side by side from `sm`. */
export function DetailLine({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-control flex-col justify-center gap-0.5 py-1 text-sm sm:flex-row sm:items-center sm:gap-3">
      <dt className="text-muted-foreground sm:w-55 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 flex-1 wrap-anywhere">{children}</dd>
    </div>
  )
}
