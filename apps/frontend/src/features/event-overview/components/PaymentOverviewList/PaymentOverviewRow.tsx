import { Link } from "@tanstack/react-router"
import { ChevronRight, Clock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { applicationPaymentsLink } from "@/lib/application-detail-link"
import { formatDate, formatDateInAppZone } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { paymentStatusBadge } from "@/lib/payment-status-badge"
import { termLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import { OverpaymentTooltip } from "@/features/event-overview/components/OverpaymentTooltip"
import { PaymentReminderCheckbox } from "@/features/event-overview/components/PaymentOverviewList/PaymentReminderCheckbox"
import { getDisplayedPaymentStatus } from "@/features/event-overview/lib/payment-overview-status"

// Figma (Design system v2): Platby · přeplatek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-94266 (360 px: 28384-94638)
export function PaymentOverviewRow({
  entry,
  eventId,
  isSelecting,
  isSelected,
  isLimitReached,
  onToggle,
  onRecord,
}: {
  entry: PaymentOverviewEntry
  eventId: string
  isSelecting: boolean
  isSelected: boolean
  /** The pick holds what one send takes; only unticking is left. */
  isLimitReached: boolean
  onToggle: (isSelected: boolean) => void
  onRecord: (trigger: HTMLElement) => void
}) {
  const { t } = useTranslation("eventOverview")
  const status = getDisplayedPaymentStatus(entry)
  const name = `${entry.firstName} ${entry.lastName}`
  const detail = applicationPaymentsLink(eventId, entry.applicationId, "payments")
  const owed = entry.amountOwedCzk
  const action = owed > 0 ? t("payment.record") : owed < 0 ? t("payment.returnOverpayment") : null
  const reminder = entry.lastReminderDeliveredAt
    ? t("paymentReminder.sentOn", { date: formatDate(entry.lastReminderDeliveredAt) })
    : entry.lastReminderAt
      ? t("paymentReminder.queued")
      : entry.reminderDisabled
        ? t("paymentReminder.disabled")
        : null
  return (
    <li className={cn("border-t", isSelected && "bg-accent")}>
      {/* The name link stretches over the row (its ::after), so the row is a real link for middle and
          Ctrl+click too; the button sits above it. */}
      <div
        className={cn(
          "relative flex flex-col gap-2 px-4 py-3 text-sm md:flex-row md:items-center md:gap-4 md:py-2",
          !isSelecting && "cursor-pointer hover:bg-muted",
        )}
      >
        <div className="flex min-w-0 flex-1 items-start gap-4 max-md:pr-8">
          {isSelecting ? (
            <PaymentReminderCheckbox
              entry={entry}
              isSelected={isSelected}
              isLimitReached={isLimitReached}
              onToggle={onToggle}
            />
          ) : null}
          <div className="flex min-w-0 flex-col gap-0.5">
            {isSelecting ? (
              <span className="font-semibold">{name}</span>
            ) : (
              <Link
                {...detail}
                className="font-semibold after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ring focus-visible:after:outline-solid"
              >
                {name}
              </Link>
            )}
            {entry.applicationNumber !== undefined && (
              <span className="hidden text-muted-foreground md:block">
                #{entry.applicationNumber}
              </span>
            )}
            <span className="text-muted-foreground">
              {termLine({ name: entry.termName, startsOn: entry.startsOn, endsOn: entry.endsOn })}
              {" · "}
              {t("paymentsOverview.symbol", { value: entry.variableSymbol })}
            </span>
            {/* Not in the frame: the list owes a due date for every application, and its reminder. */}
            <span className="flex flex-wrap gap-x-1 text-muted-foreground">
              <span>
                {t("paymentsOverview.dueOn")} {formatDateInAppZone(entry.paymentDueAt)}
              </span>
              {reminder ? (
                <>
                  <span aria-hidden>·</span>
                  <span>{`${t("paymentReminder.rowLabel")}: ${reminder}`}</span>
                </>
              ) : null}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          <span className="flex items-center gap-1">
            <Badge variant={paymentStatusBadge[status]}>
              {t(`paymentsOverview.statuses.${status}`)}
            </Badge>
            <OverpaymentTooltip amountCzk={-owed} />
          </span>
          {entry.overdue ? (
            <Badge variant="critical">
              <Clock aria-hidden />
              {t("paymentsOverview.statuses.OVERDUE")}
            </Badge>
          ) : null}
          {owed > 0 ? (
            <span className="font-medium tabular-nums">
              {t("paymentsOverview.debtAmount", { amount: formatCzk(owed) })}
            </span>
          ) : null}
          {action ? (
            <Button
              variant="outline"
              size="sm"
              aria-label={`${action} ${name}`}
              className="relative z-10"
              onClick={(event) => onRecord(event.currentTarget)}
            >
              {action}
            </Button>
          ) : null}
          {isSelecting ? null : (
            <ChevronRight
              aria-hidden
              className="size-5 shrink-0 max-md:absolute max-md:top-4 max-md:right-4"
            />
          )}
        </div>
      </div>
    </li>
  )
}
