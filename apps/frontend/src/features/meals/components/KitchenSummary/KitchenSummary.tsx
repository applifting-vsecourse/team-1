import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { cn } from "@/lib/utils"

import { kitchenSummaryQueryOptions } from "@/features/meals/api/meals"
import { KitchenDailyMeals } from "@/features/meals/components/KitchenDailyMeals/KitchenDailyMeals"
import { AllergiesSection } from "@/features/meals/components/KitchenSummary/AllergiesSection"
import { useKitchenPrint } from "@/features/meals/components/KitchenSummary/hooks/useKitchenPrint"
import { useKitchenSearch } from "@/features/meals/components/KitchenSummary/hooks/useKitchenSearch"
import { useKitchenSpreadsheetExport } from "@/features/meals/components/KitchenSummary/hooks/useKitchenSpreadsheetExport"
import { KitchenGroupingSelect } from "@/features/meals/components/KitchenSummary/KitchenGroupingSelect"
import { KitchenTermSelect } from "@/features/meals/components/KitchenSummary/KitchenTermSelect"
import { KitchenToolbar } from "@/features/meals/components/KitchenSummary/KitchenToolbar"
import { ParticipantNotes } from "@/features/meals/components/KitchenSummary/ParticipantNotes"
import { SpecialRequestsSection } from "@/features/meals/components/KitchenSummary/SpecialRequestsSection"
import { MealScheduleEditor } from "@/features/meals/components/MealScheduleEditor/MealScheduleEditor"
import { OrganizerMealRoster } from "@/features/meals/components/OrganizerMealRoster"

// Figma (Design system v2): Kitchen export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254760 (360 px: 28024-23819)
export function KitchenSummary({ eventId, eventName }: { eventId: string; eventName: string }) {
  const { t } = useTranslation("meals")
  const { termId, view, grouping, setView, setTerm, setGrouping } = useKitchenSearch()
  const { data, isPending, fetchStatus, error, refetch } = useQuery({
    ...kitchenSummaryQueryOptions(
      eventId,
      view === "summary" ? (termId ?? undefined) : undefined,
      view === "summary",
    ),
    enabled: view !== "schedule",
  })
  // The merged table per participant is the drawn default (24969-10806); by category stays a choice.
  const isByParticipant = grouping === "participant"

  const term = data?.find((entry) => entry.termId === termId) ?? data?.[0]
  const isAwaitingSummary = view === "summary" && fetchStatus !== "idle"
  const outputTerm =
    view === "summary" && !isAwaitingSummary && !error && term?.snapshotProof ? term : undefined
  const spreadsheet = useKitchenSpreadsheetExport(eventId, outputTerm)
  const { print, isPrintRecorded } = useKitchenPrint(eventId, outputTerm)

  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-6",
        // A print the browser menu starts cannot wait for the record: it leaves the restrictions out.
        !isPrintRecorded && "print:[&_[data-sensitive]]:hidden",
      )}
      data-print-area
    >
      <div className="contents print:hidden">
        <SectionHeader
          isTitleHidden
          title={t("kitchen.title")}
        />
      </div>
      <KitchenToolbar
        eventId={eventId}
        view={view}
        onViewChange={setView}
        exportButton={outputTerm ? spreadsheet.button : undefined}
        onPrint={outputTerm ? print : undefined}
      />
      {view === "schedule" ? (
        <MealScheduleEditor eventId={eventId} />
      ) : error ? (
        <ErrorState
          title={t("kitchen.title")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : isPending || isAwaitingSummary ? (
        <LoadingState />
      ) : term && data ? (
        <>
          <KitchenTermSelect
            terms={data}
            value={term.termId}
            onChange={setTerm}
          />
          <KitchenDailyMeals
            term={term}
            eventName={eventName}
            className={view === "edit" ? "hidden print:block" : undefined}
          />
          {view === "edit" && (
            <h2 className="text-lg font-semibold tabular-nums print:hidden">
              {t("kitchen.confirmed", { count: term.confirmedParticipants ?? term.total })}
            </h2>
          )}
          {view === "summary" ? (
            <KitchenGroupingSelect
              value={grouping}
              onChange={setGrouping}
            />
          ) : null}
          <CardGrid
            className={cn(
              // Each card keeps its own height; in print the column of cards takes the full width.
              "print:flex print:flex-col print:items-stretch",
              view === "edit" && "lg:grid-cols-1",
            )}
          >
            {view === "edit" ? (
              <OrganizerMealRoster
                key={term.termId}
                eventId={eventId}
                termId={term.termId}
              />
            ) : isByParticipant ? (
              <ParticipantNotes
                eventId={eventId}
                term={term}
              />
            ) : (
              <>
                <AllergiesSection
                  eventId={eventId}
                  term={term}
                />
                {term.specialRequests.length > 0 ? (
                  <SpecialRequestsSection
                    eventId={eventId}
                    term={term}
                  />
                ) : null}
              </>
            )}
          </CardGrid>
        </>
      ) : null}
    </section>
  )
}
