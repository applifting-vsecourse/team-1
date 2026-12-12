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
import { IncomeCard } from "@/features/economics/components/IncomeCard"
import {
  NoCosts,
  OverviewError,
  OverviewLoading,
} from "@/features/economics/components/OverviewState"
import { ParticipantCostCard } from "@/features/economics/components/ParticipantCostCard"

// Figma (Design system v2): Výsledek akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-147699
// Figma (Design system v2): Výsledek · Očekávaně · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-144228 (360 px: 27777-144514)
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
  const [amountView, setAmountView] = useState("actual")
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))

  const hasNoCosts = query.data?.itemCount === 0 && !query.data.hasUnassignedExpenses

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
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {hasNoCosts ? null : <CostCategoriesChart categories={query.data.categorySummaries} />}
            {/* Also without costs: an income can come before the first of them. */}
            <IncomeCard
              eventId={eventId}
              incomes={query.data.incomes}
              total={query.data.result.otherIncome}
            />
          </div>
        </>
      ) : query.isPending ? (
        <OverviewLoading />
      ) : null}
    </div>
  )
}
