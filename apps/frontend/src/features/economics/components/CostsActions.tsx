import { Settings2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"

// On a phone all three actions stay in sight, one under another and a size lower; the shared row
// would keep the secondary ones in „⋯“.
// The shared row grows its children; in a column that would squash them, hence the `flex-none`.
const stackedActions =
  "max-lg:flex-col max-lg:items-stretch max-lg:*:flex-none! max-lg:*:flex-col max-lg:*:items-stretch max-lg:*:*:flex-none!"
const toolbarAction = "max-lg:h-10"

export function CostsActions({
  hasOverview,
  hasAdd,
  onAdd,
  onRecordExpense,
  onManageCategories,
}: {
  /** Recording and categories need the loaded list. */
  hasOverview: boolean
  hasAdd: boolean
  onAdd: () => void
  onRecordExpense: () => void
  onManageCategories: () => void
}) {
  const { t } = useTranslation("economics")
  return (
    <SectionActions
      className={stackedActions}
      secondary={
        hasOverview ? (
          <>
            <Button
              data-expense-toolbar
              variant="outline"
              size="lg"
              className={toolbarAction}
              onClick={onRecordExpense}
            >
              {t("expense.record")}
            </Button>
            <Button
              data-cost-categories
              variant="outline"
              size="lg"
              className={toolbarAction}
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
            className={toolbarAction}
            onClick={onAdd}
          >
            {t("add")}
          </Button>
        ) : null
      }
    />
  )
}
