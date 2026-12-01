import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"

import { deleteCostCategory, refreshCostCategories } from "@/features/economics/api/categories"
import type { CostCategory } from "@/features/economics/api/costs"

// Figma (Design system v2): #823 Dialog · Odebrat kategorii? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151639 (360 px: node-id=27782-154980)
export function DeleteCostCategoryDialog({
  eventId,
  category,
  onClose,
}: {
  eventId: string
  category: CostCategory
  /** `refusal` says why the category stayed. */
  onClose: (refusal?: string) => void
}) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteCostCategory(eventId, category.id),
    // The dialog stays pending until the lists are current.
    onSettled: () => refreshCostCategories(client),
  })
  const confirm = async () => {
    try {
      await mutation.mutateAsync()
    } catch (error) {
      onClose((error as Error).message)
      return
    }
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-120"
        // The categories dialog comes back and takes the focus.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
        }}
      >
        <DialogTitle className="text-xl/7">{t("categories.removeTitle")}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {t("categories.removeDescription", { name: category.name })}
        </DialogDescription>
        <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none [&>button]:min-h-12">
          <Button
            variant="outline"
            size="xl"
            className="px-5"
            disabled={mutation.isPending}
            onClick={() => {
              onClose()
            }}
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
            {t("categories.removeConfirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
