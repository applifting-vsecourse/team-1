import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions } from "@/features/economics/api/costs"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { NoCosts } from "@/features/economics/components/NoCosts"
import { OverviewError } from "@/features/economics/components/OverviewError"
import { OverviewLoading } from "@/features/economics/components/OverviewLoading"
import { ScenarioView } from "@/features/economics/components/ScenarioView/ScenarioView"

export function ScenariosPage({
  onShowIncome,
  eventId,
  onShowResult,
  onShowCosts,
}: {
  onShowIncome: () => void
  eventId: string
  onShowResult: () => void
  onShowCosts: () => void
}) {
  const { t } = useTranslation("economics")
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))
  const overview = query.data

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("views.scenarios")} />
      <SectionHeader
        isTitleHidden
        title={t("views.scenarios")}
      />
      <EconomicsViews
        view="scenarios"
        onChange={(view) => {
          if (view === "income") return onShowIncome()
          if (view === "result") onShowResult()
          else onShowCosts()
        }}
      />
      {query.isError ? <OverviewError onRetry={() => void query.refetch()} /> : null}
      {overview ? (
        overview.itemCount === 0 && !overview.hasUnassignedExpenses && !overview.reserve ? (
          <NoCosts onShowCosts={onShowCosts} />
        ) : (
          // A scenario of one event never carries over to another.
          <ScenarioView
            key={eventId}
            overview={overview}
          />
        )
      ) : query.isPending ? (
        <OverviewLoading />
      ) : null}
    </div>
  )
}
