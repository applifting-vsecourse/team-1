import { useState } from "react"
import { useTranslation } from "react-i18next"

import { BillingStatusBadge } from "@/components/molecules/BillingStatusBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { modulesLabel } from "@/lib/modules-label"
import { formatCzk } from "@/lib/money"

import type { OrganizationEvent } from "@/features/admin-organizations/api/adminOrganizations"
import { EventBillingMenu } from "@/features/admin-organizations/components/EventBillingMenu"
import { MarkBilledDialog } from "@/features/admin-organizations/components/MarkBilledDialog"
import { MarkPaidDialog } from "@/features/admin-organizations/components/MarkPaidDialog"

// Figma (Design system v2): Detail organizace · akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-71981 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-72291)
export function OrganizationEventList({ events }: { events: OrganizationEvent[] }) {
  const { t } = useTranslation("adminFees")
  const { t: organizationText } = useTranslation("adminOrganizations")
  const heading = organizationText("eventCount", { count: events.length })
  const [billed, setBilled] = useState<OrganizationEvent | null>(null)
  const [paid, setPaid] = useState<OrganizationEvent | null>(null)
  const menu = (event: OrganizationEvent) => (
    <EventBillingMenu
      event={event}
      onBill={() => setBilled(event)}
      onPay={() => setPaid(event)}
    />
  )

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg/6 font-semibold md:hidden">{heading}</h2>
      <Card className="hidden gap-0 overflow-hidden py-0 md:flex">
        <h2 className="px-6 py-5 text-lg/6 font-semibold">{heading}</h2>
        <Table>
          <TableHeader>
            <TableRow className="*:px-3 *:first:pl-6 *:last:pr-6 hover:bg-transparent">
              <TableHead className="w-[24%]">{t("event")}</TableHead>
              <TableHead className="whitespace-normal">{t("firstTermStart")}</TableHead>
              <TableHead className="w-[24%]">{t("modules")}</TableHead>
              <TableHead className="text-right">{t("participants")}</TableHead>
              <TableHead className="text-right whitespace-normal">
                {t("pricePerParticipant")}
              </TableHead>
              <TableHead className="text-right">{t("fee")}</TableHead>
              <TableHead colSpan={2}>{organizationText("billing.column")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow
                key={event.eventId}
                className="text-base *:px-3 *:py-4 *:first:pl-6 *:last:pr-6 hover:bg-transparent"
              >
                <TableCell className="wrap-anywhere whitespace-normal">{event.name}</TableCell>
                <TableCell>
                  {event.firstTermStartsOn ? formatDate(event.firstTermStartsOn) : "—"}
                </TableCell>
                <TableCell className="text-sm whitespace-normal text-muted-foreground">
                  {modulesLabel(t, event.modules)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{event.participants}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCzk(event.pricePerParticipantCzk)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatCzk(event.feeCzk)}</TableCell>
                <TableCell className="whitespace-normal">
                  {event.billing ? (
                    <div className="flex flex-col items-start gap-1">
                      <BillingStatusBadge status={event.billing.status} />
                      {event.billing.date ? (
                        <span className="px-1 text-sm text-muted-foreground">
                          {formatDate(event.billing.date)}
                        </span>
                      ) : null}
                    </div>
                  ) : event.isFree ? (
                    <Badge className="bg-wash">{t("free")}</Badge>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="w-14 text-right">{menu(event)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="gap-0 overflow-hidden py-0 md:hidden">
        <ul className="divide-y divide-border">
          {events.map((event) => (
            <li
              key={event.eventId}
              className="flex flex-col gap-2 px-4 py-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-medium wrap-anywhere">{event.name}</p>
                <p className="font-semibold whitespace-nowrap tabular-nums">
                  {formatCzk(event.feeCzk)}
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                {event.firstTermStartsOn ? `${formatDate(event.firstTermStartsOn)} · ` : ""}
                {modulesLabel(t, event.modules)}
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {event.participants} × {formatCzk(event.pricePerParticipantCzk)}
              </p>
              <div className="flex min-h-9 items-center justify-between gap-2 border-t border-border pt-2">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {event.billing ? (
                    <>
                      <BillingStatusBadge status={event.billing.status} />
                      {event.billing.date ? formatDate(event.billing.date) : null}
                    </>
                  ) : event.isFree ? (
                    <Badge className="bg-wash">{t("free")}</Badge>
                  ) : (
                    "—"
                  )}
                </div>
                {menu(event)}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {billed ? (
        <MarkBilledDialog
          event={billed}
          onClose={() => setBilled(null)}
        />
      ) : null}
      {paid ? (
        <MarkPaidDialog
          event={paid}
          onClose={() => setPaid(null)}
        />
      ) : null}
    </section>
  )
}
