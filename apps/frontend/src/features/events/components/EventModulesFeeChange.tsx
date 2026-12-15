import { useTranslation } from "react-i18next"

import { currentLanguage, INTL_LOCALES } from "@/i18n"
import type { EventModule } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import type { EventFee } from "@/features/events/api/event-fee"

// Figma (Design system v2): Zapnutí modulů, přehled poplatku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-106994
export function EventModulesFeeChange({ modules, fee }: { modules: EventModule[]; fee: EventFee }) {
  const { t } = useTranslation("events")
  const amount = new Intl.NumberFormat(INTL_LOCALES[currentLanguage()])
  const extraPrice = modules.reduce((total, module) => total + fee.modulePricesCzk[module], 0)
  const nextPrice = fee.pricePerParticipantCzk + extraPrice
  const nextFee = fee.isFree ? 0 : fee.participants * nextPrice

  return (
    <dl className="divide-y divide-border rounded-md bg-wash px-4 text-sm">
      {modules.map((module) => (
        <div
          key={module}
          className="flex items-start justify-between gap-3 py-3"
        >
          <dt>{t(`modules.${module}.name`)}</dt>
          <dd className="shrink-0 text-right font-medium">
            +{formatCzk(fee.modulePricesCzk[module])}
            <span className="hidden sm:inline"> {t("modules.confirm.perParticipant")}</span>
          </dd>
        </div>
      ))}
      <div className="flex items-start justify-between gap-3 py-3">
        <dt className="font-medium">{t("fee.card.price")}</dt>
        <dd className="shrink-0 text-right font-semibold">
          {amount.format(fee.pricePerParticipantCzk)} → {formatCzk(nextPrice)}
        </dd>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-3">
        <dt className="font-medium">{t("fee.card.title")}</dt>
        <dd className="row-span-2 text-right font-semibold">
          {amount.format(fee.feeCzk)} → {formatCzk(nextFee)}
        </dd>
        <dd className="text-muted-foreground">
          {fee.isFree
            ? t("fee.card.freeHint")
            : t("modules.confirm.feeCalculation", {
                count: fee.participants,
                price: formatCzk(nextPrice),
              })}
        </dd>
      </div>
    </dl>
  )
}
