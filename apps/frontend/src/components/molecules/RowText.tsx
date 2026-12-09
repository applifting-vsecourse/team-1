import type { ReactNode } from "react"

/** The left side of a row: a Semi Bold name and, under it, one muted line. */
export function RowText({ title, description }: { title: ReactNode; description?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 text-sm">
      <span className="font-semibold wrap-anywhere">{title}</span>
      {description ? (
        <span className="wrap-anywhere text-muted-foreground tabular-nums">{description}</span>
      ) : null}
    </span>
  )
}
