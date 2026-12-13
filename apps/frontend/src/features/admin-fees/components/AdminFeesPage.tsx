import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PageHeader } from "@/components/molecules/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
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
import { isIsoDate } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { adminFeesQueryOptions, type AdminFees } from "@/features/admin-fees/api/adminFees"
import { useAdminFeesSpreadsheetExport } from "@/features/admin-fees/hooks/useAdminFeesSpreadsheetExport"
import { modulesLabel } from "@/features/admin-fees/lib/modules-label"

/**
 * The platform admin's overview: the fees of every organization for the events whose first term
 * starts in the period, grouped by organization, with a spreadsheet of the same.
 */
// Figma (Design system v2): Správce platformy · Poplatky za období · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-29357 (360 px: node-id=28319-33908)
// Figma (Design system v2): Poplatky · prázdné období · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-35333 (360 px: node-id=28319-35546)
export function AdminFeesPage() {
  const { t } = useTranslation("adminFees")
  const year = new Date().getFullYear()
  const [from, setFrom] = useState(`${year}-01-01`)
  const [to, setTo] = useState(`${year}-12-31`)
  const isPeriodValid = isIsoDate(from) && isIsoDate(to) && from <= to
  const {
    data: fees,
    isPending,
    error,
    refetch,
  } = useQuery({
    ...adminFeesQueryOptions(from, to),
    enabled: isPeriodValid,
  })
  const spreadsheet = useAdminFeesSpreadsheetExport(isPeriodValid ? fees : undefined, from, to)

  return (
    <>
      <PageHeader
        title={t("title")}
        hasBand
      />
      <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <div className="grid grid-cols-2 gap-3 md:flex md:gap-4">
          <PeriodField
            label={t("from")}
            value={from}
            onChange={setFrom}
            max={isIsoDate(to) ? to : undefined}
          />
          <PeriodField
            label={t("to")}
            value={to}
            onChange={setTo}
            min={isIsoDate(from) ? from : undefined}
          />
        </div>
        <div className="md:ml-auto [&>button]:w-full md:[&>button]:w-auto">
          {spreadsheet.button}
        </div>
      </div>
      {!isPeriodValid ? (
        <p
          role="alert"
          className="text-sm text-field-error"
        >
          {t("invalidPeriod")}
        </p>
      ) : isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title={t("loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : fees.eventCount === 0 ? (
        <EmptyState
          title={t("empty.title")}
          message={t("empty.message")}
        />
      ) : (
        <Overview fees={fees} />
      )}
    </>
  )
}

/** A date field like the others in the app: the name above the field, the calendar behind the icon. */
function PeriodField({
  label,
  ...props
}: {
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
}) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-2 md:w-52">
      <Label htmlFor={id}>{label}</Label>
      <DateField
        {...props}
        id={id}
        className="h-12 py-0 pr-12"
      />
    </div>
  )
}

function Overview({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
    <>
      <Card className="grid grid-cols-2 gap-0 py-0 md:grid-cols-4">
        <Summary
          label={t("summary.organizations")}
          value={String(fees.organizationCount)}
          hint={t("summary.organizationsHint")}
        />
        <Summary
          label={t("summary.events")}
          value={String(fees.eventCount)}
          hint={t("summary.eventsHint", { count: fees.freeEventCount })}
        />
        <Summary
          label={t("summary.participants")}
          value={String(fees.participants)}
          hint={t("summary.participantsHint")}
        />
        <Summary
          label={t("summary.fee")}
          value={formatCzk(fees.feeCzk)}
          hint={t("summary.feeHint")}
        />
      </Card>
      <h2 className="text-lg font-semibold tracking-tight">
        {t("eventCount", { count: fees.eventCount })}
      </h2>
      <div className={cn(box, "hidden md:block")}>
        <DesktopTable fees={fees} />
      </div>
      <MobileList fees={fees} />
    </>
  )
}

function Summary({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-b border-border p-5 even:border-l nth-last-[-n+2]:border-b-0 md:border-b-0 md:not-first:border-l">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}

const box = "overflow-hidden rounded-lg border border-border-strong bg-card"
const amountCell = "px-2 text-right tabular-nums"

function DesktopTable({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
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
}

function MobileList({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
    <div className={cn(box, "text-sm md:hidden")}>
      {fees.organizations.map((organization) => (
        <section
          key={organization.organizationId}
          aria-label={organization.name}
        >
          <div className="flex min-h-10 items-center gap-2 border-b border-border bg-wash px-4 py-2 font-semibold">
            <div className="flex min-w-0 flex-1 flex-col">
              <h3 className="wrap-anywhere">{organization.name}</h3>
              <p className="text-sm font-normal text-muted-foreground">
                {t("participantsOf", { count: organization.participants })}
              </p>
            </div>
            <span className="tabular-nums">{formatCzk(organization.feeCzk)}</span>
          </div>
          <ul className="divide-y divide-border border-b border-border">
            {organization.events.map((event) => (
              <li
                key={event.eventId}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-base font-semibold wrap-anywhere">{event.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(event.firstTermStartsOn)} · {modulesLabel(t, event.modules)}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    {event.participants} × {formatCzk(event.pricePerParticipantCzk)}
                    {event.isFree ? <Badge variant="neutral">{t("free")}</Badge> : null}
                  </p>
                </div>
                <p className="font-medium whitespace-nowrap tabular-nums">
                  {formatCzk(event.feeCzk)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="flex flex-col gap-1 border-t border-border-strong bg-wash px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex-1 text-base font-semibold">{t("total")}</span>
          <span className="font-medium tabular-nums">{formatCzk(fees.feeCzk)}</span>
        </div>
        <p className="text-muted-foreground">{t("participantsOf", { count: fees.participants })}</p>
      </div>
    </div>
  )
}
