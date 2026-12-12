import type { ReactNode } from "react"

export function TermDetailRow({
  label,
  children,
  action,
}: {
  label: string
  children: ReactNode
  action: ReactNode
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-3 text-sm sm:grid-cols-[minmax(0,30%)_minmax(0,1fr)_auto]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="contents">
        <div className="row-start-2 min-w-0 wrap-anywhere sm:row-start-auto">{children}</div>
        <div className="col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1">
          {action}
        </div>
      </dd>
    </div>
  )
}
