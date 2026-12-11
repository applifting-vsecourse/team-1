import { useTranslation } from "react-i18next"

import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { MyApplication } from "@/features/participant/api/applications"

/**
 * „Cena“ instead of „Platby“ when the event has no Platby module: the price of the whole
 * application and of each confirmed term, and a line that the payment is arranged outside Togena.
 * No account, symbol or QR.
 */
// Figma (Design system v2): Moje přihláška · vypnuté Platby a Dokumenty a logistika · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-226296 (360 px: node-id=28331-226529)
export function PriceSection({ application }: { application: MyApplication }) {
  const { t } = useTranslation("participant")
  const terms = application.terms.filter(({ status }) => status === "CONFIRMED")
  return (
    <PageSection
      id="price"
      title={t("detail.sections.price")}
    >
      <RowList>
        <div className="flex flex-col gap-1 px-4 py-3 text-sm">
          <h3 className="font-semibold">{t("priceSection.wholeApplication")}</h3>
          <p className="text-muted-foreground">
            {t("priceSection.total", { price: formatCzk(application.amountDueCzk) })}
          </p>
        </div>
        {terms.map((term) => (
          <div
            key={term.termId}
            className="flex flex-col gap-1 px-4 py-3 text-sm"
          >
            <h3 className="font-semibold wrap-anywhere">{termTitle(term)}</h3>
            <p className="text-muted-foreground">
              {t("priceSection.term", { price: formatCzk(term.priceCzk) })}
            </p>
          </div>
        ))}
      </RowList>
      <p className="text-sm text-muted-foreground">{t("priceSection.outsideTogena")}</p>
    </PageSection>
  )
}
