import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions } from "@/features/economics/api/costs"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { EventResultSummary } from "@/features/economics/components/EventResultSummary"
import { IncomeCard } from "@/features/economics/components/IncomeCard/IncomeCard"
import { OverviewError } from "@/features/economics/components/OverviewError"
import { OverviewLoading } from "@/features/economics/components/OverviewLoading"

export const Route = createFileRoute("/organizer/_app/events/$eventId/economics/incomes")({
  component: EventIncomesPage,
})

// Figma: Další příjmy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-110125 (360 px: 28384-110730)
function EventIncomesPage() {
  const { eventId } = Route.useParams()
  const navigate = Route.useNavigate()
  const { t } = useTranslation("economics")
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))
  const destinations = {
    result: ROUTES.organizer.eventEconomics,
    costs: ROUTES.organizer.eventCosts,
    scenarios: ROUTES.organizer.eventScenarios,
    income: ROUTES.organizer.eventIncomes,
  }
  const navigation = (
    <EconomicsViews
      view="income"
      onChange={(view) => void navigate({ to: destinations[view], params: { eventId } })}
    />
  )
  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("income.title")} />
      <SectionHeader
        isTitleHidden
        title={t("income.title")}
      />
      {query.isError ? <OverviewError onRetry={() => void query.refetch()} /> : null}
      {query.data ? (
        <IncomeCard
          key={eventId}
          eventId={eventId}
          navigation={navigation}
          summary={<EventResultSummary result={query.data.result} />}
          incomes={query.data.incomes}
          total={query.data.result.otherIncome}
        />
      ) : (
        navigation
      )}
      {query.isPending ? <OverviewLoading /> : null}
    </div>
  )
}
