import { useTranslation } from "react-i18next"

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

// Figma (Design system v2): Detail organizace · akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-71981 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-72291)
export function OrganizationEventList({ events }: { events: OrganizationEvent[] }) {
  const { t } = useTranslation("adminFees")
  const { t: organizationText } = useTranslation("adminOrganizations")
  const heading = organizationText("eventCount", { count: events.length })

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
                <TableCell className="text-right tabular-nums">
                  <span className="inline-flex items-center gap-2">
                    {event.isFree ? <Badge className="bg-wash">{t("free")}</Badge> : null}
                    {formatCzk(event.feeCzk)}
                  </span>
                </TableCell>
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
              className="flex items-start gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="wrap-anywhere">{event.name}</p>
                <p className="text-sm text-muted-foreground">
                  {event.firstTermStartsOn ? `${formatDate(event.firstTermStartsOn)} · ` : ""}
                  {modulesLabel(t, event.modules)}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {event.participants} × {formatCzk(event.pricePerParticipantCzk)}
                  {event.isFree ? <Badge className="bg-wash">{t("free")}</Badge> : null}
                </p>
              </div>
              <p className="whitespace-nowrap tabular-nums">{formatCzk(event.feeCzk)}</p>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
