import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { applicationKeys, participantKeys } from "@/lib/queryKeys"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import {
  withdrawalPreviewQueryOptions,
  withdrawTerms,
} from "@/features/event-overview/api/termWithdrawal"

/** The scope of a withdrawal, what it does (nothing is written yet) and the withdrawal itself. */
export function useWithdrawal({
  applicationId,
  terms,
  initialTermId,
  onSaved,
  onClose,
}: {
  applicationId: string
  terms: TermStatusDetail[]
  /** Null withdraws from the whole application. */
  initialTermId: string | null
  onSaved?: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const isWhole = initialTermId === null
  // The whole application takes all the terms, so the scope counts only for a single one.
  const [termId, setTermId] = useState(initialTermId ?? "")
  const termIds = isWhole ? terms.map((term) => term.termId) : [termId]
  const preview = useQuery(withdrawalPreviewQueryOptions(applicationId, termIds))
  const mutation = useMutation({
    mutationFn: () =>
      withdrawTerms(
        applicationId,
        termIds,
        (preview.data?.terms ?? [])
          .filter((row) => row.isWithdrawn)
          .map((row) => ({
            termId: row.termId,
            applicationId: row.substitute?.applicationId ?? null,
          })),
      ),
    // The waitlist may have changed since the preview (409): show the current substitute again.
    onError: () => client.invalidateQueries({ queryKey: overviewKeys.withdrawalPreviews() }),
    onSuccess: async () => {
      onClose()
      notify.success(t("withdrawal.done"))
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
        client.invalidateQueries({
          queryKey: applicationKeys.transport(applicationId, "organizer"),
        }),
      ])
      onSaved?.()
    },
  })

  return {
    isWhole,
    termId,
    setTermId,
    preview,
    impactRows: preview.data?.terms.filter((row) => row.isWithdrawn) ?? [],
    mutation,
  }
}
