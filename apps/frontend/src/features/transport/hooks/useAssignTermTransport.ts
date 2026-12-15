import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { applicationKeys, eventOverviewKeys, organizerKeys, participantKeys } from "@/lib/queryKeys"

import { assignTermTransport } from "@/features/transport/api/transport"

type Assignment = {
  applicationIds: string[]
  transportId: string
  isBulk?: boolean
  exceededBy?: number
}

export function useAssignTermTransport(
  eventId: string,
  termId: string,
  onSaved: (assignment: Assignment) => void,
) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ applicationIds, transportId }: Assignment) =>
      assignTermTransport(eventId, termId, applicationIds, transportId),
    onSuccess: (_, assignment) => {
      onSaved(assignment)
      const title = assignment.isBulk
        ? t("termRoster.assigned", { count: assignment.applicationIds.length })
        : t("saved")
      notify.success(
        title,
        assignment.exceededBy ? t("exceededBy", { count: assignment.exceededBy }) : undefined,
      )
    },
    onError: (error, { isBulk }) => {
      if (!isBulk) notify.error(t("saveFailed"), error.message)
    },
    onSettled: async (_, __, { applicationIds }) => {
      await Promise.all([
        ...applicationIds.map((id) =>
          client.invalidateQueries({ queryKey: applicationKeys.detail(id) }),
        ),
        client.invalidateQueries({ queryKey: organizerKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.all() }),
        client.resetQueries({ queryKey: eventOverviewKeys.attention(eventId) }),
      ])
    },
  })
}
