import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PageHeader } from "@/components/molecules/PageHeader"

import { FeesCards } from "@/features/admin-fees/components/FeesCards"
import { FeesSummary } from "@/features/admin-fees/components/FeesSummary"
import { FeesTable } from "@/features/admin-fees/components/FeesTable"
import { PeriodBar } from "@/features/admin-fees/components/PeriodBar"
import { useAdminFeesPeriod } from "@/features/admin-fees/hooks/useAdminFeesPeriod"

/**
 * The platform admin's overview: the fees of every organization for the events whose first term
 * starts in the period, grouped by organization, with a spreadsheet of the same.
 */
// Figma (Design system v2): Správce platformy · Poplatky za období · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-29357 (360 px: node-id=28319-33908)
// Figma (Design system v2): Poplatky · prázdné období · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-35333 (360 px: node-id=28319-35546)
export function AdminFeesPage() {
  const { t } = useTranslation("adminFees")
  const { from, setFrom, to, setTo, isPeriodValid, query, spreadsheet } = useAdminFeesPeriod()
  const { data: fees, isPending, error, refetch } = query

  return (
    <>
      <PageHeader
        title={t("title")}
        hasBand
      />
      <PeriodBar
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
        action={spreadsheet.button}
      />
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
        <>
          <FeesSummary fees={fees} />
          <h2 className="text-lg font-semibold tracking-tight">
            {t("eventCount", { count: fees.eventCount })}
          </h2>
          <FeesTable fees={fees} />
          <FeesCards fees={fees} />
        </>
      )}
    </>
  )
}
