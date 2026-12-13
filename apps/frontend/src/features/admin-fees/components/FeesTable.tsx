import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { AdminFees } from "@/features/admin-fees/api/adminFees"
import { modulesLabel } from "@/features/admin-fees/lib/modules-label"
import { AMOUNT_CELL as amountCell, FEES_BOX } from "@/features/admin-fees/lib/table-style"

/** Organizations with their events where there is room for the columns. */
// Figma (Design system v2): Správce platformy · Poplatky za období · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-29357
export function FeesTable({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
    <div className={cn(FEES_BOX, "hidden md:block")}>
      <Table>
        <TableHeader className="text-xs [&_tr]:border-b-2">
          <TableRow className="hover:bg-card">
            <TableHead className="pr-2 pl-4 font-semibold">{t("event")}</TableHead>
            <TableHead className="w-36 px-2 font-semibold">{t("firstTermStart")}</TableHead>
            <TableHead className="px-2 font-semibold">{t("modules")}</TableHead>
            <TableHead className={cn(amountCell, "w-32 font-semibold")}>
              {t("participants")}
            </TableHead>
            <TableHead className={cn(amountCell, "w-36 font-semibold")}>
              {t("pricePerParticipant")}
            </TableHead>
            <TableHead className={cn(amountCell, "w-40 pr-4 font-semibold")}>{t("fee")}</TableHead>
          </TableRow>
        </TableHeader>
        {fees.organizations.map((organization) => (
          <TableBody
            key={organization.organizationId}
            className="[&_tr:last-child]:border-b"
          >
            <TableRow className="h-10 bg-wash font-semibold hover:bg-wash">
              <TableHead
                scope="rowgroup"
                colSpan={3}
                className="pr-2 pl-4 font-semibold whitespace-normal"
              >
                {organization.name}
              </TableHead>
              <TableCell className={amountCell}>{organization.participants}</TableCell>
              <TableCell />
              <TableCell className={cn(amountCell, "pr-4 whitespace-nowrap")}>
                {formatCzk(organization.feeCzk)}
              </TableCell>
            </TableRow>
            {organization.events.map((event) => (
              <TableRow
                key={event.eventId}
                className="h-15 hover:bg-accent"
              >
                <TableCell className="pr-2 pl-4 text-base font-semibold wrap-anywhere whitespace-normal">
                  {event.name}
                </TableCell>
                <TableCell className="px-2">{formatDate(event.firstTermStartsOn)}</TableCell>
                <TableCell className="px-2 text-sm whitespace-normal text-muted-foreground">
                  {modulesLabel(t, event.modules)}
                </TableCell>
                <TableCell className={amountCell}>{event.participants}</TableCell>
                <TableCell className={cn(amountCell, "whitespace-nowrap")}>
                  {formatCzk(event.pricePerParticipantCzk)}
                </TableCell>
                <TableCell className={cn(amountCell, "pr-4 font-medium whitespace-nowrap")}>
                  <span className="inline-flex items-center justify-end gap-2">
                    {event.isFree ? <Badge variant="neutral">{t("free")}</Badge> : null}
                    {formatCzk(event.feeCzk)}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        ))}
        <TableFooter className="border-border-strong bg-wash">
          <TableRow className="h-13 hover:bg-wash">
            <TableCell
              colSpan={3}
              className="pr-2 pl-4 text-base font-semibold"
            >
              {t("total")}
            </TableCell>
            <TableCell className={amountCell}>{fees.participants}</TableCell>
            <TableCell />
            <TableCell className={cn(amountCell, "pr-4 whitespace-nowrap")}>
              {formatCzk(fees.feeCzk)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
      )
    </div>
  )
}
