import { useTranslation } from "react-i18next"

import { WarningTooltip } from "@/components/molecules/WarningTooltip"
import { formatCzk } from "@/lib/money"

/** An overpayment is not a payment status: it stands behind the badge of one. */
export function OverpaymentTooltip({ amountCzk }: { amountCzk: number }) {
  const { t } = useTranslation("eventOverview")

  return amountCzk > 0 ? (
    <WarningTooltip text={t("paymentsOverview.overpayment", { amount: formatCzk(amountCzk) })} />
  ) : null
}
