import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { formatWeekdayDate } from "@/lib/date"

import type { previewCopy } from "@/features/program/lib/copy"

export function CopyProgramPreview({
  plan,
  targetCount,
  isReplacing,
}: {
  plan: ReturnType<typeof previewCopy>
  targetCount: number
  isReplacing: boolean
}) {
  const { t, i18n } = useTranslation("program")
  const count = plan.copies.length
  const resultCount = count + (isReplacing ? 0 : targetCount)
  const list = new Intl.ListFormat(i18n.language, { type: "conjunction" })
  const skippedDays = list.format(plan.skippedDays.map((day) => t("copy.dayNumber", { day })))

  return (
    <section
      aria-labelledby="copy-program-preview"
      className="grid gap-6 border-t border-border pt-6"
    >
      <div
        role="status"
        className="grid gap-3"
      >
        <h3
          id="copy-program-preview"
          className="text-base font-semibold"
        >
          {t("copy.afterCopy")}
        </h3>
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2">
          <dt>{t("copy.copyCount")}</dt>
          <dd className="text-right font-semibold tabular-nums">{count}</dd>
          {plan.skipped > 0 ? (
            <>
              <dt>
                {t("copy.skippedCount")}
                {skippedDays ? (
                  <span className="block text-sm text-muted-foreground">
                    {t("copy.skippedDetail", { count: plan.skippedDays.length, days: skippedDays })}
                  </span>
                ) : null}
              </dt>
              <dd className="text-right font-semibold tabular-nums">{plan.skipped}</dd>
            </>
          ) : null}
          {targetCount > 0 ? (
            <>
              <dt>{t("copy.targetBlockCount")}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {targetCount} → {resultCount}
              </dd>
            </>
          ) : null}
        </dl>
      </div>
      {isReplacing || count === 0 || plan.overlaps.length > 0 ? (
        <Alert
          variant={isReplacing ? "destructive" : "warning"}
          className="[&>svg]:text-muted-foreground"
        >
          <TriangleAlert aria-hidden />
          {isReplacing ? (
            <AlertDescription className="text-field-error">
              {t("copy.replaceWarning")}
            </AlertDescription>
          ) : null}
          {count === 0 ? (
            <AlertDescription className="text-foreground">
              {t("copy.nothingToCopy")}
            </AlertDescription>
          ) : null}
          {plan.overlaps.length > 0 ? (
            <>
              <AlertTitle>{t("copy.timeOverlaps", { count: plan.overlaps.length })}</AlertTitle>
              <AlertDescription>
                {plan.overlaps
                  .map(({ date, first, second }) =>
                    t("copy.overlapDetail", { first, second, date: formatWeekdayDate(date) }),
                  )
                  .join(" ")}{" "}
                {t("copy.overlapCanCopy")}
              </AlertDescription>
            </>
          ) : null}
        </Alert>
      ) : null}
    </section>
  )
}
