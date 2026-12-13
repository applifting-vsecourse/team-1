import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

import { eventFeeQueryOptions } from "@/features/events/api/event-fee"
import { FeeBody } from "@/features/events/components/FeeBody"

/**
 * Fee of an event for the organizer, in the event settings under the modules: participants ×
 * the price of the enabled modules, without VAT. It is information, not a setting, so the card
 * is always open and has nothing to save.
 */
// Figma (Design system v2): Nastavení akce · Poplatek za akci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28315-4952 (360 px: node-id=28319-26774)
// Figma (Design system v2): První akce organizace zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-27758 (360 px: node-id=28319-27988)
export function EventFeeCard({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const { data: fee, isPending, error, refetch } = useQuery(eventFeeQueryOptions(eventId))

  return (
    <Card className="gap-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{t("fee.card.title")}</h3>
        {fee?.isFree ? <Badge variant="neutral">{t("fee.free")}</Badge> : null}
      </div>
      {isPending ? <LoadingState /> : null}
      {error ? (
        <ErrorState
          title={t("fee.card.loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : null}
      {fee ? <FeeBody fee={fee} /> : null}
    </Card>
  )
}
