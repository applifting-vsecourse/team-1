import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { applicationKeys, organizerKeys, participantKeys } from "@/lib/queryKeys"

import { assignTermTransport, assignTransportKey } from "@/features/transport/api/transport"

type Assignment = {
  termId: string
  applicationIds: string[]
  transportId: string
  isBulk?: boolean
  exceededBy?: number
}

export function useAssignTermTransport(
  eventId: string,
  onSaved: (assignment: Assignment) => void,
  onFailed: (termId: string, error: Error) => void,
) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  return useMutation({
    mutationKey: assignTransportKey(eventId),
    mutationFn: ({ termId, applicationIds, transportId }: Assignment) =>
      assignTermTransport(eventId, termId, applicationIds, transportId),
    onSuccess: (_, assignment) => {
      onSaved(assignment)
      const title = assignment.isBulk
        ? t("termRoster.assigned", { count: assignment.applicationIds.length })
        : t("saved")
      notify.success(
        title,
        assignment.exceededBy ? t("overCapacity", { count: assignment.exceededBy }) : undefined,
      )
    },
    onError: (error, { termId, isBulk }) => {
      if (isBulk) onFailed(termId, error)
      else notify.error(t("saveFailed"), error.message)
    },
    onSettled: async (_, __, { applicationIds }) => {
      await Promise.all([
        ...applicationIds.map((id) =>
          client.invalidateQueries({ queryKey: applicationKeys.detail(id) }),
        ),
        client.invalidateQueries({ queryKey: organizerKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.all() }),
      ])
    },
  })
}
