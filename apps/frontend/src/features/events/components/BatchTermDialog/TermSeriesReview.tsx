import { useTranslation } from "react-i18next"

import { formatTermPrice } from "@/lib/money"
import { termDates } from "@/lib/term-label"

// Figma: Série termínů · Kontrola · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-5493
export function TermSeriesReview({
  name,
  priceCzk,
  seriesPeriods,
}: {
  name: string
  priceCzk: number
  seriesPeriods: { startsOn: string; endsOn: string }[]
}) {
  const { t } = useTranslation("events")
  const count = seriesPeriods.length
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-wash p-4">
      <div>
        <p className="font-semibold">{t("terms.batch.seriesReview", { count })}</p>
        <p className="text-sm text-muted-foreground">
          {[
            name.trim() && t("terms.batch.seriesName", { name: name.trim() }),
            t("terms.batch.seriesPrice", { price: formatTermPrice(priceCzk) }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto text-sm">
        {seriesPeriods.map((dates) => (
          <li key={dates.startsOn}>{termDates(dates)}</li>
        ))}
      </ul>
    </div>
  )
}
