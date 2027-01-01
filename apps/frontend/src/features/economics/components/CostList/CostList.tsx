import { useTranslation } from "react-i18next"

import type { CostOverview } from "@/features/economics/api/costs"
import type { ReserveRowsProps } from "@/features/economics/components/ReserveRows/reserveRows"

import { CostCards } from "./CostCards"
import { CostTable } from "./CostTable"
import type { ListProps } from "./types"

/**
 * Cost items under their categories with the total: a table where there is room for its columns,
 * cards otherwise. An opened item lists its expenses. Deleting an item starts in the row menu; on
 * a phone it starts in the edit dialog.
 */
// Figma (Design system v2): #814 Náklady · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27769-124257 (360 px: node-id=27769-124291); Po přidání 27774-30834 / 27774-31501
// Figma (Design system v2): #815 Náklady · po uložení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-31854 (360 px: node-id=27774-32479); nabídka ⋯ podle #821 27774-38572
// Figma (Design system v2): #816 Náklady · Strava bez potvrzených · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-32810 (360 px: node-id=27774-33426); výpočet na mobilní kartě podle #814 27769-124291
// Figma (Design system v2): #818 Náklady · rozbalená položka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-33748 (360 px: node-id=27774-34402)
// Figma (Design system v2): #820 Výdaje bez položky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-36862 (360 px: node-id=27774-37545)
export function CostList({
  categories: categoryGroups,
  unassignedExpenses,
  total,
  isFiltered,
  ...props
}: ListProps &
  Pick<CostOverview, "categories" | "total"> & {
    isFiltered: boolean
    unassignedExpenses?: CostOverview["unassignedExpenses"]
    /** The budget reserve below the categories; not with a category filter (D-388). */
    reserve?: ReserveRowsProps
  }) {
  const { t } = useTranslation("economics")
  const categories = categoryGroups.filter(({ items }) => items.length > 0)
  const totalLabel = t(isFiltered ? "categoryFilter.total" : "total")
  const unassigned = unassignedExpenses?.expenses.length ? unassignedExpenses : undefined

  return (
    <div className="@container">
      <CostTable
        categories={categories}
        unassigned={unassigned}
        totalLabel={totalLabel}
        total={total}
        {...props}
      />
      <CostCards
        categories={categories}
        unassigned={unassigned}
        totalLabel={totalLabel}
        total={total}
        {...props}
      />
    </div>
  )
}
