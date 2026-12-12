import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PageHeader } from "@/components/molecules/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatDate } from "@/lib/date"
import { isIsoDate } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"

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
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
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
        <div className="md:ml-auto">{spreadsheet.button}</div>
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

/** A date with its name as a muted prefix inside the field (F6), 44 px high. */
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
  return (
    <div className="relative md:w-52">
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm text-muted-foreground"
      >
        {label}
      </span>
      <DateField
        {...props}
        aria-label={label}
        className="pl-12"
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
      <Card className="gap-0 overflow-hidden py-0">
        <h2 className="px-4 py-5 text-lg font-semibold tracking-tight md:px-6">
          {t("eventCount", { count: fees.eventCount })}
        </h2>
        <DesktopTable fees={fees} />
        <MobileList fees={fees} />
      </Card>
    </>
  )
}

function Summary({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-b border-border p-5 even:border-l md:border-b-0 md:not-first:border-l">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}

function DesktopTable({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  const number = "px-3 py-2.5 text-right"
  return (
    <table className="hidden w-full text-base md:table">
      <thead>
        <tr className="border-b-2 border-border text-left text-sm font-semibold">
          <th className="py-2.5 pr-3 pl-6 font-semibold">{t("event")}</th>
          <th className="px-3 py-2.5 font-semibold">{t("firstTermStart")}</th>
          <th className="px-3 py-2.5 font-semibold">{t("modules")}</th>
          <th className={`${number} font-semibold`}>{t("participants")}</th>
          <th className={`${number} font-semibold`}>{t("pricePerParticipant")}</th>
          <th className="py-2.5 pr-6 pl-3 text-right font-semibold">{t("fee")}</th>
        </tr>
      </thead>
      {fees.organizations.map((organization) => (
        <tbody key={organization.organizationId}>
          <tr className="border-t border-border bg-muted font-semibold">
            <th
              scope="rowgroup"
              colSpan={3}
              className="py-3 pr-3 pl-6 text-left font-semibold"
            >
              {organization.name}
            </th>
            <td className="px-3 py-3 text-right">{organization.participants}</td>
            <td />
            <td className="py-3 pr-6 pl-3 text-right whitespace-nowrap">
              {formatCzk(organization.feeCzk)}
            </td>
          </tr>
          {organization.events.map((event) => (
            <tr
              key={event.eventId}
              className="border-t border-border"
            >
              <td className="py-4 pr-3 pl-6">{event.name}</td>
              <td className="px-3 py-4">{formatDate(event.firstTermStartsOn)}</td>
              <td className="px-3 py-4 text-sm text-muted-foreground">
                {modulesLabel(t, event.modules)}
              </td>
              <td className="px-3 py-4 text-right">{event.participants}</td>
              <td className="px-3 py-4 text-right whitespace-nowrap">
                {formatCzk(event.pricePerParticipantCzk)}
              </td>
              <td className="py-4 pr-6 pl-3 text-right whitespace-nowrap">
                <span className="inline-flex items-center justify-end gap-2">
                  {event.isFree ? <Badge variant="neutral">{t("free")}</Badge> : null}
                  {formatCzk(event.feeCzk)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  )
}

function MobileList({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
    <div className="flex flex-col gap-4 p-4 pt-0 md:hidden">
      {fees.organizations.map((organization) => (
        <section
          key={organization.organizationId}
          aria-label={organization.name}
          className="overflow-hidden rounded-lg border border-border"
        >
          <div className="flex items-start justify-between gap-3 bg-muted p-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="font-semibold">{organization.name}</h3>
              <p className="text-sm text-muted-foreground">
                {t("participantsOf", { count: organization.participants })}
              </p>
            </div>
            <p className="font-semibold whitespace-nowrap">{formatCzk(organization.feeCzk)}</p>
          </div>
          <ul className="divide-y divide-border">
            {organization.events.map((event) => (
              <li
                key={event.eventId}
                className="flex items-start justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-medium">{event.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(event.firstTermStartsOn)} · {modulesLabel(t, event.modules)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {event.participants} × {formatCzk(event.pricePerParticipantCzk)}
                  </p>
                  {event.isFree ? (
                    <Badge
                      variant="neutral"
                      className="mt-1"
                    >
                      {t("free")}
                    </Badge>
                  ) : null}
                </div>
                <p className="font-medium whitespace-nowrap">{formatCzk(event.feeCzk)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
