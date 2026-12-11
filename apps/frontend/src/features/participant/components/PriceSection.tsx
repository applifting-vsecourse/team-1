import { useTranslation } from "react-i18next"

import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { MyApplication } from "@/features/participant/api/applications"

/**
 * „Cena“ instead of „Platby“ when the event has no Platby module: the price of the application and
 * of each term, and a line that the payment is arranged outside Togena. No account, symbol or QR.
 */
// Figma (Design system v2): Moje přihláška bez modulu Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-240587
export function PriceSection({ application }: { application: MyApplication }) {
  const { t } = useTranslation("participant")
  const terms = application.terms.filter(({ status }) => status !== "CANCELLED")
  return (
    <PageSection
      id="price"
      title={t("detail.sections.price")}
    >
      <RowList>
        <ExpandableRow
          title={t("priceSection.wholeApplication")}
          description={formatCzk(application.amountDueCzk)}
        >
          <ul className="flex flex-col gap-1 py-2 text-sm">
            {terms.map((term) => (
              <li
                key={term.termId}
                className="flex justify-between gap-3"
              >
                <span>{termTitle(term)}</span>
                <span className="tabular-nums">{formatCzk(term.priceCzk)}</span>
              </li>
            ))}
          </ul>
        </ExpandableRow>
      </RowList>
      <p className="text-sm text-muted-foreground">{t("priceSection.outsideTogena")}</p>
    </PageSection>
  )
}
