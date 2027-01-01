import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

// Figma: Náklady · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-103536 (360 px: 28384-103634)
export function CostsActions({
  hasOverview,
  hasReserve,
  hasAdd,
  onAdd,
  onRecordExpense,
  onManageCategories,
  onAddReserve,
}: {
  /** Recording and categories need the loaded list. */
  hasOverview: boolean
  hasReserve: boolean
  /** The empty state on a desktop has its own add button. */
  hasAdd: boolean
  onAdd: () => void
  onRecordExpense: () => void
  onManageCategories: () => void
  onAddReserve: () => void
}) {
  const { t } = useTranslation("economics")
  return (
    <SectionActions
      shouldStackOnMobile
      hasDesktopMenu={!hasReserve}
      secondary={
        hasOverview ? (
          <>
            <Button
              data-expense-toolbar
              variant="outline"
              size="lg"
              onClick={onRecordExpense}
            >
              {t("expense.record")}
            </Button>
            <Button
              data-cost-categories
              variant="outline"
              size="lg"
              onClick={onManageCategories}
            >
              {t("categories.manage")}
            </Button>
          </>
        ) : null
      }
      primary={
        hasAdd ? (
          <Button
            data-cost-add
            size="lg"
            onClick={onAdd}
          >
            <Plus aria-hidden />
            {t("add")}
          </Button>
        ) : null
      }
      menu={
        hasOverview && !hasReserve ? (
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            onSelect={onAddReserve}
          >
            {t("reserve.add")}
          </DropdownMenuItem>
        ) : null
      }
    />
  )
}
