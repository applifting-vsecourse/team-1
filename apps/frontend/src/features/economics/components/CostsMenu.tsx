import { useTranslation } from "react-i18next"

import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

/** The „⋯“ menu of the toolbar: on a phone also the actions a desktop shows as buttons. */
export function CostsMenu({
  isDesktop,
  hasReserve,
  onRecordExpense,
  onManageCategories,
  onAddReserve,
}: {
  isDesktop: boolean
  hasReserve: boolean
  onRecordExpense: () => void
  onManageCategories: () => void
  onAddReserve: () => void
}) {
  const { t } = useTranslation("economics")
  return (
    <>
      {!isDesktop ? (
        <>
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            onSelect={onRecordExpense}
          >
            {t("expense.record")}
          </DropdownMenuItem>
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            onSelect={onManageCategories}
          >
            {t("categories.manage")}
          </DropdownMenuItem>
        </>
      ) : null}
      {!hasReserve ? (
        <DropdownMenuItem
          className={sectionMenuItemClassName}
          onSelect={onAddReserve}
        >
          {t("reserve.add")}
        </DropdownMenuItem>
      ) : null}
    </>
  )
}
