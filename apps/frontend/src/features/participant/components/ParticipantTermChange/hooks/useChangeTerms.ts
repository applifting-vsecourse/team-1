import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import { changeParticipantTerms } from "@/features/participant/api/applications"
import { submitChangeRequest } from "@/features/participant/api/changeRequests"
import { participantApplicationKeys } from "@/features/participant/api/queryKeys"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"
import type { termSelection } from "@/features/participant/components/ParticipantTermChange/lib/term-selection"

type ConfirmedChange = {
  applicationId: string
  mode: ChangeMode
  isImmediate: boolean
  selection: ReturnType<typeof termSelection>
}

export function useChangeTerms(onSaved: () => void) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  return useMutation({
    // A paused mutation can resume after the dialog has received different options.
    mutationFn: async ({ applicationId, mode, isImmediate, selection }: ConfirmedChange) => {
      const { selectedIds, currentIds, target, removedStatuses } = selection
      if (isImmediate) {
        await changeParticipantTerms(applicationId, {
          termIds: selectedIds,
          expectedCurrentTermIds: currentIds,
          expectedOutcomes:
            mode === "change" && target?.statusAfterChange
              ? [{ termId: target.id, status: target.statusAfterChange }]
              : undefined,
          expectedRemovedTerms: mode === "change" ? removedStatuses : undefined,
        })
      } else {
        await submitChangeRequest(applicationId, selectedIds, currentIds)
      }
    },
    onError: async (error, { applicationId }) => {
      const code = apiErrorCode(error)
      if (code === "TERM_SELECTION_CHANGED" || code === "TERM_CHANGE_OUTCOME_CHANGED") {
        await client.invalidateQueries({ queryKey: participantKeys.application(applicationId) })
      }
    },
    onSuccess: async (_, { mode, isImmediate }) => {
      onSaved()
      notify.success(
        t(
          !isImmediate
            ? mode === "cancel"
              ? "change.toast.requestedCancel"
              : "change.toast.requestedChange"
            : mode === "cancel"
              ? "change.toast.cancelled"
              : "change.toast.changed",
        ),
      )
      await client.invalidateQueries({ queryKey: participantKeys.applications() })
      await client.invalidateQueries({
        queryKey: participantApplicationKeys.changeRequestNotifications(),
      })
    },
  })
}
