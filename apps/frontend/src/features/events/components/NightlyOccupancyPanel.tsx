import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import Empty from "@/assets/illustrations/empty.svg?react"
import { DateTile } from "@/components/atoms/DateTile"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { formatWeekdayDate } from "@/lib/date"

import { nightlyOccupancyQueryOptions } from "@/features/events/api/rooms"

// Figma (Design system v2): Po nocích · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-244079 (mobile 27782-244282, empty 27782-244410 and 27782-244588).
export function NightlyOccupancyPanel({
  eventId,
  termId,
  termLabel,
  hasNights,
  onShowAssignment,
}: {
  eventId: string
  termId: string
  termLabel: string
  hasNights: boolean
  onShowAssignment: () => void
}) {
  const { t } = useTranslation("events")
  const query = useQuery(nightlyOccupancyQueryOptions(eventId, termId))
  if (!query.data) {
    return query.isError ? (
      <ErrorState
        title={t("nightlyOccupancy.loadFailed")}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    ) : (
      <LoadingState />
    )
  }
  const { nights, beds } = query.data

  return (
    <section
      data-print-area
      aria-label={t("nightlyOccupancy.title")}
    >
      <header className="hidden print:block">
        <h1 className="text-2xl font-bold">{t("nightlyOccupancy.title")}</h1>
        <p>{termLabel}</p>
      </header>
      {nights.length === 0 ? (
        <EmptyState
          className="gap-6 py-12"
          title={t(hasNights ? "nightlyOccupancy.empty" : "nightlyOccupancy.noNights")}
          illustration={
            <Empty
              aria-hidden
              className="size-32 print:hidden"
            />
          }
          action={
            hasNights ? (
              <Button
                variant="outline"
                size="lg"
                className="print:hidden"
                onClick={onShowAssignment}
              >
                {t("roomOverview.emptyAction")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border border-border-strong bg-card print:overflow-visible">
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,1fr)_minmax(0,2.5fr)] gap-4 border-b border-border px-4 py-2 text-sm text-muted-foreground md:grid print:hidden"
            >
              <span>{t("nightlyOccupancy.night")}</span>
              <span>{t("nightlyOccupancy.occupied")}</span>
            </div>
            <ul className="divide-y divide-border">
              {nights.map((night) => {
                const range = `${formatWeekdayDate(night.startsOn)} → ${formatWeekdayDate(night.endsOn)}`
                return (
                  <li
                    key={night.startsOn}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,2fr)] print:break-inside-avoid print:grid-cols-[1fr_auto]"
                  >
                    <DateTile
                      date={night.startsOn}
                      className="row-span-2 md:row-span-1 print:hidden"
                    />
                    <span className="text-sm">{range}</span>
                    <span className="text-sm whitespace-nowrap text-foreground tabular-nums">
                      <span className="sr-only">{t("nightlyOccupancy.occupied")} </span>
                      {night.occupied} / {beds}
                    </span>
                    <Progress
                      className="col-span-2 md:col-span-1 print:hidden"
                      value={beds ? Math.min(100, (night.occupied / beds) * 100) : 0}
                      aria-hidden="true"
                    />
                  </li>
                )
              })}
            </ul>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">{t("nightlyOccupancy.hint")}</p>
        </>
      )}
    </section>
  )
}
