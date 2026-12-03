import type { ReactNode } from "react"

export function DialogSummary({ children }: { children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>
}

export function DialogSummaryItem({
  label,
  children,
  note,
}: {
  label: string
  children: ReactNode
  note?: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex flex-col gap-1">
        <span>{children}</span>
        {note ? <span className="text-sm text-muted-foreground">{note}</span> : null}
      </dd>
    </div>
  )
}
