import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import { healthKeys, ownHealthQueryOptions, saveHealth } from "@/features/health/api/health"

/** „I have no health restriction“ as one click: the answer the to-do card asks for without opening the form. */
export function NoHealthRestrictionButton({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("health")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => saveHealth(applicationId, { note: "", consent: false, noRestriction: true }),
    onSuccess: (saved) => {
      client.setQueryData(ownHealthQueryOptions(applicationId).queryKey, saved)
      void client.invalidateQueries({ queryKey: participantKeys.application(applicationId) })
      void client.invalidateQueries({ queryKey: healthKeys.organizer(applicationId) })
    },
    onError: () => notify.error(t("saveFailed")),
  })
  return (
    <PendingButton
      type="button"
      variant="outline"
      size="lg"
      isPending={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      {t("noRestriction")}
    </PendingButton>
  )
}
