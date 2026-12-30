import type { ReactNode } from "react"

/** One thing left to do: what and for which term, with its action at the right. */
export function TodoRow({
  title,
  description,
  action,
}: {
  title: string
  description?: ReactNode
  action: ReactNode
}) {
  return (
    <div className="flex min-h-12 items-center gap-3 border-b px-4 py-2 last:border-b-0 sm:gap-4 [&>[data-slot=button]]:min-w-20 max-sm:[&>[data-slot=button]]:h-control max-sm:[&>[data-slot=button]]:rounded-control">
      <span className="flex min-w-0 flex-1 flex-col gap-x-2 gap-y-0.5 text-sm wrap-anywhere sm:flex-row sm:flex-wrap sm:items-baseline">
        <span className="font-semibold">{title}</span>
        {description ? (
          <span className="text-muted-foreground tabular-nums">{description}</span>
        ) : null}
      </span>
      {action}
    </div>
  )
}
