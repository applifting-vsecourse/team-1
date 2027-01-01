import { Settings2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"

import { AddReserveMenu } from "@/features/economics/components/AddReserveMenu"
import { CostsMenu } from "@/features/economics/components/CostsMenu"

export function CostsActions({
  hasOverview,
  hasReserve,
  hasAdd,
  isDesktop,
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
  isDesktop: boolean
  onAdd: () => void
  onRecordExpense: () => void
  onManageCategories: () => void
  onAddReserve: () => void
}) {
  const { t } = useTranslation("economics")
  return (
    <SectionActions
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
              <Settings2 aria-hidden />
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
            {t("add")}
          </Button>
        ) : (
          <AddReserveMenu onAdd={onAddReserve} />
        )
      }
      menu={
        hasOverview && hasAdd && (!isDesktop || !hasReserve) ? (
          <CostsMenu
            isDesktop={isDesktop}
            hasReserve={hasReserve}
            onRecordExpense={onRecordExpense}
            onManageCategories={onManageCategories}
            onAddReserve={onAddReserve}
          />
        ) : null
      }
    />
  )
}
