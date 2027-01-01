import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import { costKeys, deleteReserve, type OriginalReserve } from "@/features/economics/api/costs"

import { CostDeletionDialog } from "./CostDeletionDialog"

// The item confirmation layout also explains why a reserve with draws cannot be deleted (D-396).
// Figma (Design system v2): #815 Dialog · Smazat položku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49148 (360 px: node-id=27774-49238)
export function DeleteReserveDialog({
  eventId,
  reserve,
  hasDraws,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  reserve: OriginalReserve
  hasDraws: boolean
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "errors"])
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteReserve(eventId, reserve),
    onSuccess: () => {
      notify.success(t("reserve.deleted"))
    },
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const error = apiErrorCode(mutation.error)
  const hasExpenses = hasDraws || error === "COST_RESERVE_HAS_EXPENSES"
  const hasChanged = error === "COST_RESERVE_CHANGED"

  return (
    <CostDeletionDialog
      title={t("reserve.deleteTitle")}
      description={
        hasExpenses
          ? t("errors:COST_RESERVE_HAS_EXPENSES")
          : hasChanged
            ? t("errors:COST_RESERVE_CHANGED")
            : t("reserve.deleteDescription")
      }
      confirmLabel={t("delete.confirm")}
      isBlocked={hasExpenses || hasChanged}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
