import type { ReactNode } from "react"

export function TermPaymentRow({
  label,
  isLarge = false,
  children,
}: {
  label: string
  isLarge?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={isLarge ? "text-base" : undefined}>{children}</dd>
    </div>
  )
}
