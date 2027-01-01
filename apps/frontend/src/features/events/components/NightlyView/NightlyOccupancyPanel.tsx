import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import Empty from "@/assets/illustrations/empty.svg?react"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { TooltipProvider } from "@/components/ui/tooltip"

import { nightlyOccupancyQueryOptions } from "@/features/events/api/rooms"
import { NightlyBedDots } from "@/features/events/components/NightlyView/NightlyBedDots"
import { NightlyOccupancyCards } from "@/features/events/components/NightlyView/NightlyOccupancyCards"
import { NightlyOccupancyPrint } from "@/features/events/components/NightlyView/NightlyOccupancyPrint"
import { NightlyOccupancyTable } from "@/features/events/components/NightlyView/NightlyOccupancyTable"
import { NightlyStayMarker } from "@/features/events/components/NightlyView/NightlyStayMarker"

// Figma (Design system v2): Po nocích · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28225-51986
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
  const { nights } = query.data

  return (
    <section
      data-print-area
      className="print:[page:nightly-occupancy]"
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
          <TooltipProvider>
            <NightlyOccupancyTable {...query.data} />
            <NightlyOccupancyCards
              key={termId}
              {...query.data}
            />
            <NightlyOccupancyPrint {...query.data} />
          </TooltipProvider>
          <p className="mt-6 text-sm text-muted-foreground">{t("nightlyOccupancy.hint")}</p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm print:[print-color-adjust:exact]">
            <li className="flex items-center gap-2">
              <NightlyStayMarker kind="arrival" />
              {t("nightlyOccupancy.arrival")}
            </li>
            <li className="flex items-center gap-2">
              <NightlyStayMarker kind="departure" />
              {t("nightlyOccupancy.departure")}
            </li>
            <li className="hidden items-center gap-2 md:flex print:flex">
              <NightlyBedDots
                beds={2}
                occupied={1}
              />
              {t("nightlyOccupancy.bedDots")}
            </li>
          </ul>
        </>
      )}
    </section>
  )
}
