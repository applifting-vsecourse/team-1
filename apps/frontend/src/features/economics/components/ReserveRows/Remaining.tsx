import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { Reserve } from "@/features/economics/api/costs"

/** „Zbývá: X“ under the bar, or in red how much the draws exceed the reserve. */
export function Remaining({
  reserve,
  id,
  className,
}: {
  reserve: Reserve
  id?: string
  className?: string
}) {
  const { t } = useTranslation("economics")
  if (reserve.overdrawn > 0) {
    return (
      <span
        id={id}
        className={cn(
          "flex items-center gap-1 text-xs/4.5 font-medium text-field-error",
          className,
        )}
      >
        <TriangleAlert
          aria-hidden
          className="size-4 shrink-0"
        />
        {t("reserve.overdrawn", { amount: formatCzk(reserve.overdrawn) })}
      </span>
    )
  }
  if (reserve.closed) return null
  return (
    <span
      id={id}
      className={cn("block text-xs/4.5 font-medium text-muted-foreground", className)}
    >
      {t("reserve.remaining", { amount: formatCzk(reserve.remaining) })}
    </span>
  )
}
