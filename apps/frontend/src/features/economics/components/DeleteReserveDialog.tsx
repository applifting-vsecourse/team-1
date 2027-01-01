import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import { costKeys, deleteReserve } from "@/features/economics/api/costs"

import { CostDeletionDialog } from "./CostDeletionDialog"

// The confirmation follows an item's, but a draw always prevents deletion (D-396).
export function DeleteReserveDialog({
  eventId,
  hasDraws,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  hasDraws: boolean
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "errors"])
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteReserve(eventId),
    onSuccess: () => {
      notify.success(t("reserve.deleted"))
    },
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  // Another organizer may have drawn from the reserve since the list was loaded.
  const isBlocked = hasDraws || apiErrorCode(mutation.error) === "COST_RESERVE_HAS_EXPENSES"

  return (
    <CostDeletionDialog
      title={t("reserve.deleteTitle")}
      description={
        isBlocked ? t("errors:COST_RESERVE_HAS_EXPENSES") : t("reserve.deleteDescription")
      }
      confirmLabel={t("delete.confirm")}
      isBlocked={isBlocked}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
