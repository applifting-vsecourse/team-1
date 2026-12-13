import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { formatCzk } from "@/lib/money"

import { eventFeeQueryOptions, type EventFee } from "@/features/events/api/event-fee"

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

function FeeBody({ fee }: { fee: EventFee }) {
  const { t } = useTranslation("events")
  return (
    <>
      <dl className="flex flex-col divide-y divide-border sm:flex-row sm:divide-x sm:divide-y-0">
        <Metric
          label={t("fee.card.participants")}
          value={String(fee.participants)}
          hint={t("fee.card.participantsHint")}
          className="pb-3 sm:pr-4 sm:pb-0"
        />
        <Metric
          label={t("fee.card.price")}
          value={formatCzk(fee.pricePerParticipantCzk)}
          hint={t("fee.card.priceHint")}
          className="py-3 sm:px-4 sm:py-0"
        />
        <Metric
          label={t("fee.card.fee")}
          value={formatCzk(fee.feeCzk)}
          hint={
            fee.isFree
              ? t("fee.card.freeHint")
              : t("fee.card.feeHint", {
                  participants: fee.participants,
                  price: formatCzk(fee.pricePerParticipantCzk),
                })
          }
          className="pt-3 sm:pt-0 sm:pl-4"
        />
      </dl>
      <table className="w-full text-sm">
        <caption className="sr-only">{t("fee.card.modulesCaption")}</caption>
        <thead>
          <tr className="border-b-2 border-border text-left font-semibold">
            <th className="py-2.5 font-semibold">{t("fee.card.moduleColumn")}</th>
            <th className="py-2.5 text-right font-semibold">{t("fee.card.priceColumn")}</th>
          </tr>
        </thead>
        <tbody>
          {fee.modules.map((line) => (
            <tr
              key={line.module}
              className="border-t border-border first:border-t-0"
            >
              <td className="py-3">{t(`modules.${line.module}.name`)}</td>
              <td className="py-3 text-right whitespace-nowrap">{formatCzk(line.priceCzk)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <WhoWeCount isOpenAtStart={!fee.isFree} />
    </>
  )
}

function Metric({
  label,
  value,
  hint,
  className,
}: {
  label: string
  value: string
  hint: string
  className?: string
}) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-1 ${className ?? ""}`}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight">{value}</dd>
      <dd className="text-sm text-muted-foreground">{hint}</dd>
    </div>
  )
}

// A short rule list does not fit a tooltip, and a tooltip does not work on touch screens.
function WhoWeCount({ isOpenAtStart }: { isOpenAtStart: boolean }) {
  const { t } = useTranslation("events")
  const [isOpen, setIsOpen] = useState(isOpenAtStart)
  const Chevron = isOpen ? ChevronDown : ChevronRight
  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="flex flex-col gap-2 border-t border-border pt-1"
    >
      <CollapsibleTrigger className="flex min-h-control w-fit items-center gap-3 rounded-sm text-sm font-medium text-link focus-visible:outline-2 focus-visible:outline-ring">
        <Chevron
          aria-hidden
          className="size-5"
        />
        {t("fee.rules.title")}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-1.5 pb-1 pl-8 text-sm">
        <p>{t("fee.rules.confirmed")}</p>
        <p>{t("fee.rules.excluded")}</p>
        <p>{t("fee.rules.cancelled")}</p>
      </CollapsibleContent>
    </Collapsible>
  )
}
