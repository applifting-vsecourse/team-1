import type { UseQueryResult } from "@tanstack/react-query"
import { Bus, CheckCircle2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { useEventModules } from "@/lib/event-modules"

import type { Attention } from "@/features/event-overview/api/attention"
import { AttentionCard } from "@/features/event-overview/components/AttentionCards/AttentionCard"
import { attentionCards } from "@/features/event-overview/components/AttentionCards/lib/attention-cards"

// Figma: Přehled s kartou Nedoručené e-maily · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-18612
export function AttentionCards({
  eventId,
  query,
}: {
  eventId: string
  query: UseQueryResult<Attention>
}) {
  const { t } = useTranslation("eventOverview")
  const { payments: hasPayments, documentsLogistics: hasTransport } = useEventModules(eventId)
  const { data, error, refetch } = query

  if (error) {
    return (
      <ErrorState
        title={t("attention.loadFailed")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (!data) return null
  const cards = attentionCards(data, t).filter(
    (card) => (card.key !== "debt" || hasPayments) && (card.key !== "documents" || hasTransport),
  )
  const { failed, uncertain, returned } = data.emailDeliveryIssues
  const issueCount = failed + uncertain + returned
  const overCapacity = hasTransport ? data.transportOverCapacity.count : 0
  const isClear = issueCount === 0 && overCapacity === 0 && cards.every((card) => card.count === 0)
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold">{t("attention.heading")}</h2>
      {isClear && (
        <Alert
          role="status"
          className="border-border bg-status-success-bg"
        >
          <CheckCircle2
            aria-hidden
            className="text-status-success"
          />
          <AlertTitle>{t("attention.clear.title")}</AlertTitle>
        </Alert>
      )}
      <CardGrid className={isClear ? "items-stretch opacity-72" : "items-stretch"}>
        {cards.map((card) => (
          <AttentionCard
            key={card.key}
            eventId={eventId}
            icon={card.icon}
            title={card.title}
            search={card.search}
          >
            {card.body}
          </AttentionCard>
        ))}
        {overCapacity > 0 && (
          <AttentionCard
            eventId={eventId}
            icon={Bus}
            to={ROUTES.organizer.eventTransport}
            search={{ term: data.transportOverCapacity.termId ?? undefined }}
            title={t("attention.overCapacity.title", { count: overCapacity })}
          />
        )}
        <AttentionCard
          eventId={eventId}
          to={ROUTES.organizer.eventEmailDeliveryIssues}
          title={t("attention.emailDeliveryIssues.title", { count: issueCount })}
        >
          {t("attention.emailDeliveryIssues.body", { failed, uncertain })}
          {returned > 0 && t("attention.emailDeliveryIssues.returned", { returned })}
        </AttentionCard>
      </CardGrid>
    </section>
  )
}
