import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions } from "@/features/economics/api/costs"
import { BreakEvenCard } from "@/features/economics/components/BreakEvenCard"
import { CostCategoriesChart } from "@/features/economics/components/CostCategoriesChart"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { EventResultSummary } from "@/features/economics/components/EventResultSummary"
import { NoCosts } from "@/features/economics/components/NoCosts"
import { OverviewError } from "@/features/economics/components/OverviewError"
import { OverviewLoading } from "@/features/economics/components/OverviewLoading"
import { ParticipantCostCard } from "@/features/economics/components/ParticipantCostCard"

// Figma: Výsledek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-101746 (360 px: 28384-102124)
// Figma (Design system v2): Výsledek · Očekávaně · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-144228 (360 px: 27777-144514)
export function EventResultPage({
  onShowIncome,
  eventId,
  onShowCosts,
  onShowScenarios,
}: {
  onShowIncome: () => void
  eventId: string
  onShowCosts: () => void
  onShowScenarios: () => void
}) {
  const { t } = useTranslation("economics")
  const [amountView, setAmountView] = useState("actual")
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))

  const hasNoCosts =
    query.data?.itemCount === 0 && !query.data.hasUnassignedExpenses && !query.data.reserve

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
          if (view === "income") return onShowIncome()
          if (view === "costs") onShowCosts()
          else onShowScenarios()
        }}
      />
      {query.isError ? <OverviewError onRetry={() => void query.refetch()} /> : null}
      {query.data ? (
        <>
          <div className="flex flex-col items-start">
            <Select
              value={amountView}
              onValueChange={setAmountView}
            >
              <ToolbarSelectTrigger label={t("result.amountView.label")} />
              <SelectContent>
                <SelectItem value="actual">{t("result.amountView.actual")}</SelectItem>
                <SelectItem value="expected">{t("result.amountView.expected")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <EventResultSummary
            onShowIncome={onShowIncome}
            result={query.data.result}
            hasExpectedIncome={amountView === "expected"}
          />
          {hasNoCosts ? (
            <NoCosts onShowCosts={onShowCosts} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <BreakEvenCard overview={query.data} />
              <ParticipantCostCard overview={query.data} />
            </div>
          )}
          {hasNoCosts ? null : (
            <CostCategoriesChart
              categories={query.data.categorySummaries}
              reserve={query.data.reserveSummary}
            />
          )}
        </>
      ) : query.isPending ? (
        <OverviewLoading />
      ) : null}
    </div>
  )
}
