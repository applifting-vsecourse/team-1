import type { ReactNode } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { CostCategory } from "@/features/economics/api/costs"

const rowAction = "size-9 text-muted-foreground"
// One function for every render, so each runs only when its element appears.
const takeFocus = (control: HTMLButtonElement | null) => {
  control?.focus()
}

export function CostCategoryRow({
  category,
  focusAction,
  handle,
  onEdit,
  onRemove,
}: {
  category: CostCategory
  handle?: ReactNode
  /** The control that gets the focus when the row comes back. */
  focusAction?: "edit" | "remove"
  onEdit: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation("economics")

  return (
    <div className="flex min-h-9 items-center gap-2">
      {handle ?? (
        <span
          aria-hidden
          className="size-9 shrink-0"
        />
      )}
      <span className="min-w-0 flex-1 text-sm wrap-anywhere">{category.name}</span>
      {category.defaultKey === "OTHER" ? (
        <span className="shrink-0 text-sm text-muted-foreground">{t("categories.alwaysLast")}</span>
      ) : (
        <div className="flex">
          <Button
            ref={focusAction === "edit" ? takeFocus : undefined}
            variant="ghost"
            size="icon"
            className={rowAction}
            aria-label={t("categories.edit", { name: category.name })}
            title={t("categories.edit", { name: category.name })}
            onClick={onEdit}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            ref={focusAction === "remove" ? takeFocus : undefined}
            variant="ghost"
            size="icon"
            className={rowAction}
            aria-label={t("categories.remove", { name: category.name })}
            title={t("categories.remove", { name: category.name })}
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      )}
    </div>
  )
}
