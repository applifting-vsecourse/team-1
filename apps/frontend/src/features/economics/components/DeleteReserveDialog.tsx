import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import { costKeys, deleteReserve } from "@/features/economics/api/costs"

import { CostDeletionDialog } from "./CostDeletionDialog"

// #953 uses the item confirmation layout. AK11 blocks deletion when the reserve has draws (D-396).
// Figma (Design system v2): #815 Dialog · Smazat položku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49148 (360 px: node-id=27774-49238)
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
