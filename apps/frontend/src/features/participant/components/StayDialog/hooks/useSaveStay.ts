import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { applicationsKeyOf } from "@/lib/queryKeys"

import { saveStay, type Stay, type WriterRole } from "@/features/participant/api/applications"

/** Saves or deletes the stay of one term; both fields empty is the deletion. */
export function useSaveStay({
  applicationId,
  termId,
  writer,
  onSaved,
}: {
  applicationId: string
  termId: string
  writer: WriterRole
  onSaved: () => void
}) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  return useMutation({
    mutationFn: (next: Stay) => saveStay(applicationId, termId, next, writer),
    onSuccess: async (_data, next) => {
      onSaved()
      notify.success(
        t(
          next.lateArrival === null && next.earlyDeparture === null
            ? "stay.toast.deleted"
            : "stay.toast.saved",
        ),
      )
      await client.invalidateQueries({ queryKey: applicationsKeyOf(writer) })
    },
  })
}
