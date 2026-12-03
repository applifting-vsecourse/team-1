import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import { costKeys, deleteCostItem, type ListedCostItem } from "@/features/economics/api/costs"

// An item with recorded expenses cannot be deleted: the dialog says so and only closes.
// Figma (Design system v2): #815 Dialog · Smazat položku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49148 (360 px: node-id=27774-49238) — the toast after it is not drawn (approved addition)
// Figma (Design system v2): #818 Dialog · Smazat položku s výdaji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49972 (360 px: node-id=27774-50066)
export function DeleteCostItemDialog({
  eventId,
  item,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  item: ListedCostItem
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "errors"])
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteCostItem(eventId, item.id),
    onSuccess: () => {
      notify.success(t("delete.deleted"))
    },
    // The dialog stays pending until the list and its totals are current.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const confirm = async () => {
    try {
      await mutation.mutateAsync()
    } catch {
      return
    }
    onClose()
  }
  // Also when the expense was recorded elsewhere since the list was loaded.
  const isBlocked =
    item.expenses.length > 0 || apiErrorCode(mutation.error) === "COST_ITEM_HAS_EXPENSES"

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        // The blocked dialog has only the alert, which announces itself.
        {...(isBlocked ? { "aria-describedby": undefined } : {})}
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">{t("delete.title")}</DialogTitle>
        {isBlocked ? (
          <>
            <Alert variant="destructive">
              <CircleX aria-hidden />
              <AlertTitle className="font-normal">
                {t("COST_ITEM_HAS_EXPENSES", { ns: "errors" })}
              </AlertTitle>
            </Alert>
            <DialogFooter className="sm:*:flex-none [&>button]:min-h-12">
              <Button
                variant="outline"
                size="xl"
                className="px-5"
                onClick={onClose}
              >
                {t("delete.close")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogDescription className="text-sm text-muted-foreground">
              {t("delete.description", { name: item.name })}
            </DialogDescription>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>{mutation.error.message}</AlertTitle>
              </Alert>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none [&>button]:min-h-12">
              <Button
                variant="outline"
                size="xl"
                className="px-5"
                disabled={mutation.isPending}
                onClick={onClose}
              >
                {t("dialog.cancel")}
              </Button>
              <PendingButton
                variant="destructive"
                size="xl"
                className="px-5"
                isPending={mutation.isPending}
                onClick={() => {
                  void confirm()
                }}
              >
                {t("delete.confirm")}
              </PendingButton>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
