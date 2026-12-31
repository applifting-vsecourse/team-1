import { CircleCheck, Download } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import { type StatementImportResult } from "@/features/event-overview/api/bankStatements"
import { downloadCsv, resultFileName } from "@/features/event-overview/lib/download-csv"

// Figma: Nahrání výpisu · záhlaví poznané samo (Fio nebo zapamatované)
// Desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67656
// Mobil https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67901
export function StatementSummary({
  result,
  fileName,
}: {
  result: StatementImportResult
  fileName: string
}) {
  const { t } = useTranslation("eventOverview")
  const cards = [
    {
      key: "matched",
      amountCzk: result.matchedCzk,
      count: result.matchedCount,
    },
    {
      key: "unmatched",
      amountCzk: Math.round(result.unmatchedCzk),
      count: result.unmatchedCount,
    },
    {
      key: "overpaid",
      amountCzk: result.overpaidCzk,
      count: result.overpaidCount,
    },
  ] as const
  return (
    <div className="flex flex-col gap-4">
      {result.source === "saved" || result.source === "fio" ? (
        <p className="flex items-start gap-2 wrap-anywhere">
          <CircleCheck
            className="mt-1 size-5 shrink-0 text-status-success"
            aria-hidden
          />
          <span>
            {fileName}{" "}
            <span className="text-muted-foreground">
              · {t(`bankStatement.result.${result.source}`)}
            </span>
          </span>
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <Card
            key={card.key}
            className="gap-2 p-4"
          >
            <p className="flex items-baseline justify-between gap-4">
              <span>{t(`bankStatement.result.${card.key}`)}</span>
              <MoneyAmount
                amountCzk={card.amountCzk}
                className="text-xl font-semibold"
              />
            </p>
            <p className="text-muted-foreground">
              {t("bankStatement.result.payments", { count: card.count })}
            </p>
          </Card>
        ))}
      </div>
      {result.duplicateCount > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("bankStatement.result.duplicates", { count: result.duplicateCount })}
        </p>
      ) : null}
      {result.ignoredCount > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("bankStatement.result.ignored", { count: result.ignoredCount })}
        </p>
      ) : null}
      <Button
        variant="outline"
        size="lg"
        className="self-start"
        onClick={() => downloadCsv(resultFileName(fileName), result.annotatedCsv)}
      >
        <Download aria-hidden />
        {t("bankStatement.result.download")}
      </Button>
    </div>
  )
}
