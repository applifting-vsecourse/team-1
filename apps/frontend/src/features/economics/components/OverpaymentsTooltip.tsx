import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { formatCzk } from "@/lib/money"

export function OverpaymentsTooltip({ amount }: { amount: number }) {
  const { t } = useTranslation("economics")

  return (
    <TouchHelpTooltip
      icon={<Info aria-hidden />}
      label={t("result.overpaymentsHelp")}
      text={t("result.overpayments", { amount: formatCzk(amount) })}
      className="-my-1.5 size-8"
    />
  )
}
