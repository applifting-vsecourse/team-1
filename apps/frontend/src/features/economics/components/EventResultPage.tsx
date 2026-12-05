import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions } from "@/features/economics/api/costs"
import { BreakEvenCard } from "@/features/economics/components/BreakEvenCard"
import { CostCategoriesChart } from "@/features/economics/components/CostCategoriesChart"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { EventResultSummary } from "@/features/economics/components/EventResultSummary"
import {
  NoCosts,
  OverviewError,
  OverviewLoading,
} from "@/features/economics/components/OverviewState"
import { ParticipantCostCard } from "@/features/economics/components/ParticipantCostCard"

// Figma (Design system v2): Výsledek akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-147699
export function EventResultPage({
  eventId,
  onShowCosts,
  onShowScenarios,
}: {
  eventId: string
  onShowCosts: () => void
  onShowScenarios: () => void
}) {
  const { t } = useTranslation("economics")
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("result.title")} />
      <SectionHeader
        isTitleHidden
        title={t("result.title")}
      />
      <EconomicsViews
        view="result"
        onChange={(view) => {
          if (view === "costs") onShowCosts()
          else onShowScenarios()
        }}
      />
      {query.isError ? <OverviewError onRetry={() => void query.refetch()} /> : null}
      {query.data ? (
        <>
          <EventResultSummary result={query.data.result} />
          {query.data.itemCount === 0 && !query.data.hasUnassignedExpenses ? (
            <NoCosts onShowCosts={onShowCosts} />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <BreakEvenCard overview={query.data} />
                <ParticipantCostCard overview={query.data} />
              </div>
              <CostCategoriesChart categories={query.data.categorySummaries} />
            </>
          )}
        </>
      ) : query.isPending ? (
        <OverviewLoading />
      ) : null}
    </div>
  )
}
