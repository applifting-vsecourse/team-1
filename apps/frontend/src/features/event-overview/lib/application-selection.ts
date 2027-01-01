import type { TFunction } from "i18next"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { BulkEvaluationResult } from "@/features/event-overview/api/bulkEvaluation"

/**
 * The applications a bulk decision works with. Only what the filter shows counts, so narrowing the
 * filter never decides on a hidden row; without one term to decide in, nothing is selected.
 */
export function selectApplications(
  applications: ListedApplication[],
  selectedIds: ReadonlySet<string>,
  hasTerm: boolean,
): { selected: ListedApplication[]; isAllSelected: boolean } {
  const selected = hasTerm ? applications.filter((row) => selectedIds.has(row.id)) : []
  return {
    selected,
    isAllSelected: applications.length > 0 && selected.length === applications.length,
  }
}

/** The title and the detail of the message after a bulk evaluation. */
export function bulkEvaluationMessage(
  { confirmed, waitlisted, rejected, unchanged }: BulkEvaluationResult,
  t: TFunction<"eventOverview">,
): { title: string; description?: string } {
  const restCount = waitlisted.length + rejected.length
  if (confirmed.length + restCount === 0 && unchanged.length > 0) {
    return { title: t("bulk.doneUnchanged", { count: unchanged.length }) }
  }
  const confirmedText = t("bulkEvaluation.doneConfirmed", { count: confirmed.length })
  const restText =
    rejected.length > 0
      ? t("bulkEvaluation.doneRejected", { count: rejected.length })
      : t("bulkEvaluation.doneSubstitutes", { count: waitlisted.length })
  const summary =
    restCount > 0
      ? t("bulkEvaluation.doneSplit", { confirmed: confirmedText, rest: restText })
      : confirmedText
  return {
    title: t("bulkEvaluation.doneTitle", { count: confirmed.length + restCount }),
    description:
      unchanged.length > 0
        ? t("bulkEvaluation.doneSplit", {
            confirmed: summary,
            rest: t("bulkEvaluation.doneUnchanged", { count: unchanged.length }),
          })
        : summary,
  }
}
