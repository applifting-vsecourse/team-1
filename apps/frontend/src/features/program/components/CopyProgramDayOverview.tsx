import { useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import type { copyDayOverview } from "@/features/program/lib/copy"
import { formatDayHeader } from "@/features/program/lib/days"

function shortDay(date: string) {
  const { weekday, date: shortDate } = formatDayHeader(date)
  return `${weekday} ${shortDate}`
}

// Figma: Přehled po dnech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-59983
export function CopyProgramDayOverview({
  days,
  shouldOpenByDefault,
}: {
  days: ReturnType<typeof copyDayOverview>
  shouldOpenByDefault: boolean
}) {
  const { t } = useTranslation("program")
  const [isManuallyExpanded, setIsManuallyExpanded] = useState<boolean>()
  const isOpen = isManuallyExpanded ?? shouldOpenByDefault

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsManuallyExpanded}
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="-ml-2 px-2 text-link"
        >
          {t(isOpen ? "copy.hideDays" : "copy.showDays")}
          {isOpen ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 divide-y rounded-control border border-border">
          {days.map(({ sourceDate, targetDate, day, count, isSkipped, overlaps }) => (
            <li
              key={sourceDate}
              className="flex flex-col gap-1 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
              <div className="min-w-0">
                <p>
                  {day && (
                    <strong className="mr-2 font-medium">{t("copy.overviewDay", { day })}</strong>
                  )}
                  {shortDay(sourceDate)} → {targetDate ? shortDay(targetDate) : "—"}
                </p>
                {overlaps.length > 0 && (
                  <p className="text-muted-foreground">
                    {overlaps
                      .map(({ first, second }) => t("copy.overviewPair", { first, second }))
                      .join(" · ")}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 text-muted-foreground">
                <span>{t("copy.overviewBlocks", { count })}</span>
                {overlaps.length > 0 && (
                  <span className="rounded-full bg-status-warning-bg px-2 py-1 text-foreground">
                    {t("copy.overviewOverlaps", { count: overlaps.length })}
                  </span>
                )}
                {isSkipped && (
                  <span className="rounded-full bg-wash px-2 py-1 text-foreground">
                    {t("copy.overviewSkipped")}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
