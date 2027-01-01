import { useTranslation } from "react-i18next"

import type { CostOverview } from "@/features/economics/api/costs"
import { CostCategoryFilter } from "@/features/economics/components/CostCategoryFilter"
import { CostList } from "@/features/economics/components/CostList/CostList"
import type { ListProps } from "@/features/economics/components/CostList/types"
import type { ReserveRowsProps } from "@/features/economics/components/ReserveRows/reserveRows"

/** The category filter above the list of items, narrowed to the selected category. */
export function CostsOverviewList({
  overview,
  selectedCategory,
  onCategoryChange,
  reserve,
  ...listProps
}: ListProps & {
  overview: CostOverview
  selectedCategory?: CostOverview["categories"][number]
  onCategoryChange: (categoryId: string) => void
  /** Left out with a category filter: no category includes the reserve (D-388). */
  reserve?: ReserveRowsProps
}) {
  const { t } = useTranslation("economics")
  const total = selectedCategory
    ? {
        plan: selectedCategory.plan,
        paid: selectedCategory.paid,
        forecast: selectedCategory.forecast,
      }
    : overview.total
  return (
    <>
      <CostCategoryFilter
        categories={overview.categories}
        selectedId={selectedCategory?.id}
        onChange={onCategoryChange}
      />
      {selectedCategory ? null : (
        <p className="text-sm text-muted-foreground">
          {t("itemCount", { total: overview.itemCount })}
        </p>
      )}
      <CostList
        categories={selectedCategory ? [selectedCategory] : overview.categories}
        unassignedExpenses={
          !selectedCategory || selectedCategory.id === overview.unassignedExpenses.categoryId
            ? overview.unassignedExpenses
            : undefined
        }
        total={total}
        isFiltered={Boolean(selectedCategory)}
        reserve={selectedCategory ? undefined : reserve}
        {...listProps}
      />
    </>
  )
}
