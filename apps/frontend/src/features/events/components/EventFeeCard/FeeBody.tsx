import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { EventFee } from "@/features/events/api/event-fee"
import { FeeMetric } from "@/features/events/components/EventFeeCard/FeeMetric"
import { WhoWeCount } from "@/features/events/components/WhoWeCount"

/** The metrics, the price per enabled module and the rules of who is counted. */
// Figma (Design system v2): Nastavení akce · Poplatek za akci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28315-4952 (360 px: node-id=28319-26774)
export function FeeBody({ fee }: { fee: EventFee }) {
  const { t } = useTranslation("events")
  return (
    <>
      <dl className="flex flex-col divide-y divide-border sm:flex-row sm:divide-x sm:divide-y-0">
        <FeeMetric
          label={t("fee.card.participants")}
          value={String(fee.participants)}
          hint={t("feeParticipantsHint", { ns: "common" })}
          isHintInTooltip
          className="pb-3 sm:pr-4 sm:pb-0"
        />
        <FeeMetric
          label={t("fee.card.price")}
          value={formatCzk(fee.pricePerParticipantCzk)}
          hint={t("fee.card.priceHint")}
          className="py-3 sm:px-4 sm:py-0"
        />
        <FeeMetric
          label={t("fee.card.fee")}
          value={formatCzk(fee.feeCzk)}
          hint={
            fee.isFree
              ? t("fee.card.freeHint")
              : t("fee.card.feeHint", {
                  participants: fee.participants,
                  price: formatCzk(fee.pricePerParticipantCzk),
                })
          }
          className="pt-3 sm:pt-0 sm:pl-4"
        />
      </dl>
      <table className="w-full text-sm">
        <caption className="sr-only">{t("fee.card.modulesCaption")}</caption>
        <thead>
          <tr className="border-b-2 border-border text-left font-semibold">
            <th className="py-2.5 font-semibold">{t("fee.card.moduleColumn")}</th>
            <th className="py-2.5 text-right font-semibold">{t("fee.card.priceColumn")}</th>
          </tr>
        </thead>
        <tbody>
          {fee.modules.map((line) => (
            <tr
              key={line.module}
              className="border-t border-border first:border-t-0"
            >
              <td className="py-3">{t(`modules.${line.module}.name`)}</td>
              <td className="py-3 text-right whitespace-nowrap">{formatCzk(line.priceCzk)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <WhoWeCount isOpenAtStart={!fee.isFree} />
    </>
  )
}
