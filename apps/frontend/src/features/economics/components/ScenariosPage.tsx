import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { currentLanguage } from "@/i18n"
import { MAX_AMOUNT_CZK, MAX_QUANTITY } from "@/lib/amount"
import { formatCzk } from "@/lib/money"

import { costOverviewQueryOptions, type CostOverview } from "@/features/economics/api/costs"
import { BreakEvenChart } from "@/features/economics/components/BreakEvenChart"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import {
  NoCosts,
  OverviewError,
  OverviewLoading,
} from "@/features/economics/components/OverviewState"
import { ScenarioControl } from "@/features/economics/components/ScenarioControl"
import { ScenarioSummary } from "@/features/economics/components/ScenarioSummary"
import {
  defaultScenario,
  evaluateScenario,
  priceSliderMax,
  type Scenario,
} from "@/features/economics/lib/scenario"

// Figma (Design system v2): Co kdyby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-143017; mobil 27782-145341, před přihláškami 27782-143728
function ScenarioView({ overview }: { overview: CostOverview }) {
  const { t } = useTranslation("economics")
  const defaults = defaultScenario(overview)
  // Only what the organizer changed: the rest follows the data of the event. Nothing is stored.
  const [changes, setChanges] = useState<Partial<Scenario>>({})
  const scenario = { ...defaults, ...changes }
  const { capacity } = overview.estimate
  // Without rooms there is no capacity to end the slider with.
  const countMax = capacity || Math.max(defaults.count, 100)

  return (
    <>
      <Card className="gap-4 p-5">
        <div className="flex flex-col items-start gap-2 md:flex-row md:items-center md:justify-between">
          <h3 className="text-base font-semibold">{t("scenarios.title")}</h3>
          <Button
            variant="ghost"
            size="sm"
            className="h-control md:h-9"
            onClick={() => {
              setChanges({})
            }}
          >
            <RefreshCw aria-hidden />
            {t("scenarios.reset")}
          </Button>
        </div>
        <ScenarioControl
          label={t("scenarios.count")}
          value={scenario.count}
          onChange={(count) => {
            setChanges((current) => ({ ...current, count }))
          }}
          format={String}
          limit={MAX_QUANTITY}
          sliderMax={countMax}
          minLabel="0"
          maxLabel={capacity ? t("scenarios.capacity", { total: capacity }) : String(countMax)}
        />
        <ScenarioControl
          label={t("scenarios.price")}
          value={scenario.price}
          onChange={(price) => {
            setChanges((current) => ({ ...current, price }))
          }}
          format={(price) => formatCzk(price)}
          limit={MAX_AMOUNT_CZK}
          sliderMax={priceSliderMax(defaults.price)}
          step={100}
          minLabel={formatCzk(0)}
          maxLabel={formatCzk(priceSliderMax(defaults.price))}
        />
      </Card>
      <ScenarioSummary outcome={evaluateScenario(overview, scenario)} />
      <BreakEvenChart
        overview={overview}
        scenario={scenario}
        countMax={countMax}
      />
    </>
  )
}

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
