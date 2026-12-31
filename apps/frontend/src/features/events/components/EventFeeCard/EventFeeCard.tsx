import { useQuery } from "@tanstack/react-query"
import { ReceiptText } from "lucide-react"
import { useTranslation } from "react-i18next"

import { BillingStatusBadge } from "@/components/molecules/BillingStatusBadge"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SETTINGS_CARD_CLASS, SettingsCardHeader } from "@/components/molecules/SettingsCard"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { todayIsoInAppZone } from "@/lib/date-input"

import { eventFeeQueryOptions } from "@/features/events/api/event-fee"
import { EventInvoice } from "@/features/events/components/EventFeeCard/EventInvoice"
import { FeeBody } from "@/features/events/components/EventFeeCard/FeeBody"

/**
 * Fee of an event for the organizer, in the event settings under the modules: participants ×
 * the price of the enabled modules, without VAT. It is information, not a setting, so the card
 * is always open and has nothing to save.
 */
// Figma (Design system v2): Nastavení akce · Poplatek za akci · stavy vyúčtování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-53527 (360 px: 28406-53595)
// Figma (Design system v2): Nastavení akce · Poplatek za akci · vyúčtováno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52935 (360 px: 28406-53125)
// Figma (Design system v2): Nastavení akce · Poplatek za akci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-97342 (360 px: 28384-97747)
// Figma (Design system v2): První akce organizace zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-27758 (360 px: node-id=28319-27988)
export function EventFeeCard({
  eventId,
  organizationId,
}: {
  eventId: string
  organizationId: string
}) {
  const { t } = useTranslation("events")
  const { data: fee, isPending, error, refetch } = useQuery(eventFeeQueryOptions(eventId))

  const settledAt = fee?.billing.status === "PAID" ? fee.billing.paidAt : fee?.billing.billedAt
  return (
    <Card className={`gap-4 ${SETTINGS_CARD_CLASS}`}>
      <SettingsCardHeader
        icon={ReceiptText}
        title={t("fee.card.title")}
        description={t("fee.card.description")}
        aside={
          fee?.isFree ? (
            <Badge variant="neutral">{t("fee.free")}</Badge>
          ) : fee ? (
            <BillingStatusBadge
              status={fee.billing.status}
              date={settledAt ? todayIsoInAppZone(new Date(settledAt)) : null}
            />
          ) : null
        }
      />
      {isPending ? <LoadingState /> : null}
      {error ? (
        <ErrorState
          title={t("fee.card.loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : null}
      {fee && !fee.isFree && fee.billing.amounts ? (
        <EventInvoice
          eventId={eventId}
          organizationId={organizationId}
          billing={fee.billing}
        />
      ) : null}
      {fee ? <FeeBody fee={fee} /> : null}
    </Card>
  )
}
