import { useQuery } from "@tanstack/react-query"
import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions } from "@/features/economics/api/costs"
import { BreakEvenCard } from "@/features/economics/components/BreakEvenCard"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { EventResultSummary } from "@/features/economics/components/EventResultSummary"
import { ParticipantCostCard } from "@/features/economics/components/ParticipantCostCard"

// Figma (Design system v2): Výsledek akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-147699
export function EventResultPage({
  eventId,
  onShowCosts,
}: {
  eventId: string
  onShowCosts: () => void
}) {
  const { t } = useTranslation(["economics", "common"])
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
        onChange={onShowCosts}
      />
      {query.isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert variant="destructive">
            <CircleX aria-hidden />
            <AlertTitle className="text-base/6 font-semibold">{t("result.loadFailed")}</AlertTitle>
          </Alert>
          <Button
            variant="outline"
            size="xl"
            className="px-5"
            onClick={() => void query.refetch()}
          >
            {t("state.retry", { ns: "common" })}
          </Button>
        </div>
      ) : null}
      {query.data ? (
        <>
          <EventResultSummary result={query.data.result} />
          {query.data.itemCount === 0 && !query.data.hasUnassignedExpenses ? (
            <EmptyState
              title={t("result.emptyTitle")}
              message={t("result.emptyMessage")}
              className="mx-auto w-full max-w-102 px-12 py-14 md:px-6 md:py-22"
              action={
                <Button
                  size="lg"
                  className="h-12 w-full"
                  onClick={onShowCosts}
                >
                  {t("result.showCosts")}
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <BreakEvenCard overview={query.data} />
              <ParticipantCostCard overview={query.data} />
            </div>
          )}
        </>
      ) : query.isPending ? (
        <Card
          role="status"
          className="gap-4 p-6"
        >
          <Skeleton className="h-6 bg-border" />
          <Skeleton className="h-4 bg-border" />
          <Skeleton className="h-3.5 bg-border" />
          <Skeleton className="h-6 bg-border" />
          <Skeleton className="h-3.5 bg-border" />
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        </Card>
      ) : null}
    </div>
  )
}
