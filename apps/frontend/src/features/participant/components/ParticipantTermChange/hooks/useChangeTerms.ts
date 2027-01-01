import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import { changeParticipantTerms } from "@/features/participant/api/applications"
import { submitChangeRequest } from "@/features/participant/api/changeRequests"
import { participantApplicationKeys } from "@/features/participant/api/queryKeys"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"

/** Changes the terms at once, or files a request when the organizer has to approve it. */
export function useChangeTerms({
  applicationId,
  mode,
  isImmediate,
  selectedIds,
  onSaved,
}: {
  applicationId: string
  mode: ChangeMode
  isImmediate: boolean
  selectedIds: string[]
  onSaved: () => void
}) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      if (isImmediate) {
        await changeParticipantTerms(applicationId, selectedIds)
        return false
      }
      await submitChangeRequest(applicationId, selectedIds)
      return true
    },
    onSuccess: async (isRequest) => {
      onSaved()
      notify.success(
        t(
          isRequest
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
