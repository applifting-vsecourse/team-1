import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

/** Loading or a failed load, under the header of the list where the overview has one. */
export function OverviewPending({
  error,
  onRetry,
  listHeader,
}: {
  error: Error | null
  onRetry: () => void
  listHeader?: ReactNode
}) {
  const { t } = useTranslation("events")
  const state = error ? (
    <ErrorState
      title={t("rooms.loadFailed")}
      error={error}
      onRetry={onRetry}
    />
  ) : (
    <LoadingState />
  )
  return listHeader ? (
    <Card className="gap-0 pt-0 print:contents">
      {listHeader}
      {state}
    </Card>
  ) : (
    state
  )
}
