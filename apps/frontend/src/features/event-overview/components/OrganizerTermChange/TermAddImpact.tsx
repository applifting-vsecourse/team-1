import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"

import type { AddedTerm, TermChangePreview } from "@/features/event-overview/api/termChange"
import { ImpactFigure } from "@/features/event-overview/components/ImpactFigure"

/** What the added term costs and how many beds it has left. */
export function TermAddImpact({
  added,
  gender,
}: {
  added: AddedTerm
  gender: TermChangePreview["gender"]
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <section className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium">{t("termChange.impact.title")}</h3>
      <dl className="flex flex-col gap-2 [&_dd]:text-sm [&_dd]:whitespace-normal [&>div]:flex-row [&>div]:justify-between">
        <ImpactFigure label={t("termChange.impact.price")}>
          <MoneyAmount amountCzk={added.priceCzk} />
        </ImpactFigure>
        <ImpactFigure label={t("termChange.impact.paid")}>
          <MoneyAmount amountCzk={added.paidCzk} />
        </ImpactFigure>
        <ImpactFigure label={t("termChange.impact.toPay")}>
          <MoneyAmount amountCzk={added.toPayCzk} />
        </ImpactFigure>
        <ImpactFigure label={t(`termChange.impact.freeBeds.${gender}`)}>
          {Math.max(0, added.genderFree)} / {added.genderCapacity}
        </ImpactFigure>
      </dl>
    </section>
  )
}
