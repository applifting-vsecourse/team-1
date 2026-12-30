import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import { healthKeys, ownHealthQueryOptions, saveHealth } from "@/features/health/api/health"

export function useDeclineHealthRestriction(applicationId: string) {
  const { t } = useTranslation("health")
  const client = useQueryClient()
  return async () => {
    const saved = await saveHealth(applicationId, { note: "", consent: false, noRestriction: true })
    client.setQueryData(ownHealthQueryOptions(applicationId).queryKey, saved)
    notify.success(t("saved"))
    await Promise.all([
      client.invalidateQueries({ queryKey: participantKeys.application(applicationId) }),
      client.invalidateQueries({ queryKey: healthKeys.organizer(applicationId) }),
    ])
  }
}
