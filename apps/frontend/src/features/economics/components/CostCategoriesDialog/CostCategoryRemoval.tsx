import { useId } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"

import type { CostCategory } from "@/features/economics/api/costs"

// One function for every render, so it runs only when the button appears.
const takeFocus = (control: HTMLButtonElement | null) => {
  control?.focus()
}

/** The confirmation of a removal, in place of the category's row. */
// Figma (Design system v2): #823 Dialog · Odebrat kategorii? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151639 (360 px: node-id=27782-154980) — drawn as a second dialog; its sentence and buttons stand in the row instead
export function CostCategoryRemoval({
  category,
  isPending,
  onCancel,
  onConfirm,
}: {
  category: CostCategory
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("economics")
  const textId = useId()

  return (
    <div
      role="group"
      aria-labelledby={textId}
      className="flex flex-wrap items-center justify-end gap-2 rounded-control bg-wash p-3"
    >
      <p
        id={textId}
        className="w-full text-sm wrap-anywhere"
      >
        {t("categories.removeDescription", { name: category.name })}
      </p>
      <Button
        ref={takeFocus}
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={onCancel}
      >
        {t("dialog.cancel")}
      </Button>
      <PendingButton
        variant="destructive"
        size="sm"
        isPending={isPending}
        onClick={onConfirm}
      >
        {t("categories.removeConfirm")}
      </PendingButton>
    </div>
  )
}
