import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { formatDate } from "@/lib/date"

export type BillingStatus = "UNBILLED" | "BILLED" | "PAID"

const VARIANTS = { UNBILLED: "neutral", BILLED: "warning", PAID: "positive" } as const

/** Settlement of the platform fee: not billed neutral, billed warning, paid positive. */
// Figma (Design system v2): Štítek · Nevyúčtováno / Vyúčtováno / Uhrazeno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-53527
export function BillingStatusBadge({
  status,
  date,
}: {
  status: BillingStatus
  date?: string | null
}) {
  const { t } = useTranslation()
  const label = t(`billing.status.${status}`)
  return (
    <Badge variant={VARIANTS[status]}>
      {date ? t("billing.statusOn", { status: label, date: formatDate(date) }) : label}
    </Badge>
  )
}
