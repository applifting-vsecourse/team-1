import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { notify } from "@/lib/notify"
import { applicationsKeyOf } from "@/lib/queryKeys"

import { saveRoomWishes, type WriterRole } from "@/features/participant/api/applications"

/** „No wishes“ next to the add button: only before the rooms are published and without names. */
export function DeclineWishes({
  applicationId,
  termId,
  writer,
  variant = "outline",
}: {
  applicationId: string
  termId: string
  writer: WriterRole
  variant?: "outline" | "ghost"
}) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => saveRoomWishes(applicationId, termId, [], true, writer),
    onSuccess: () => client.invalidateQueries({ queryKey: applicationsKeyOf(writer) }),
    onError: () => notify.error(t("detail.steps.wishesSaveFailed")),
  })
  return (
    <PendingButton
      type="button"
      variant={variant}
      size={variant === "ghost" ? "default" : "lg"}
      isPending={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      {t("detail.steps.wishesDecline")}
    </PendingButton>
  )
}
