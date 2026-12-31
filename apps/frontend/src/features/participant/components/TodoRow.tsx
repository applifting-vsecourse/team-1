import type { ReactNode } from "react"

/** One thing left to do: what and for which term, with its action at the right. */
// The action is sized by `data-size`: a dialog trigger overwrites the kit button's `data-slot`.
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
    <div className="flex min-h-12 items-center gap-3 border-b px-4 py-2 last:border-b-0 sm:gap-4 [&>[data-size]]:min-w-20 max-sm:[&>[data-size]]:h-control max-sm:[&>[data-size]]:rounded-control">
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
