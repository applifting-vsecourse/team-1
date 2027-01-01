import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import type { OrganizerMeals, OrganizerMealState } from "@/features/meals/api/meals"
import { formatMealRestrictions } from "@/features/meals/lib/meal-label"

export function OrganizerMealRowContent({
  state,
  query: { data, fetchStatus, error, refetch },
}: {
  state: Exclude<OrganizerMealState["state"], "none">
  query: UseQueryResult<OrganizerMeals>
}) {
  const { t } = useTranslation("meals")
  if (state === "missing") return <p>{t("edit.missingHint")}</p>
  if (error) {
    return (
      <ErrorState
        title={t("own.pageTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (!data || fetchStatus !== "idle") return <LoadingState />

  const labels = formatMealRestrictions(data)
  return (
    <div className="flex flex-col gap-3 print:hidden">
      {labels && <p>{labels}</p>}
      {data.allergies && (
        <p className="break-words whitespace-pre-line">
          <strong>{t("kitchen.allergiesColumn")}</strong> · {data.allergies}
        </p>
      )}
      {data.specialRequest && (
        <p className="break-words whitespace-pre-line">
          <strong>{t("own.specialRequestLabel")}</strong> · {data.specialRequest}
        </p>
      )}
    </div>
  )
}
