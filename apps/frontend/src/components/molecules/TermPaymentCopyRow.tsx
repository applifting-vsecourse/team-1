import type { ReactNode } from "react"

import { CopyButton } from "@/components/atoms/CopyButton"

/** A payment detail with its copy button; stacked: the label, and under it the value with the button. */
export function TermPaymentCopyRow({
  label,
  value,
  copyLabel,
  isStacked,
  children,
}: {
  label: string
  value: string
  copyLabel: string
  isStacked: boolean
  children: ReactNode
}) {
  if (isStacked) {
    return (
      <div className="flex flex-col">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="flex min-w-0 items-center justify-between gap-2 text-base">
          <span className="min-w-0">{children}</span>
          <CopyButton
            value={value}
            label={copyLabel}
          />
        </dd>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-3">
        {children}
        <CopyButton
          value={value}
          label={copyLabel}
        />
      </dd>
    </div>
  )
}
