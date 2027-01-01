import { Table } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"
import type { ReserveRowsProps } from "@/features/economics/components/ReserveRows/reserveRows"
import { ReserveTableBody } from "@/features/economics/components/ReserveRows/ReserveTableBody"

import { CostTableCategory } from "./CostTableCategory"
import { CostTableFooter } from "./CostTableFooter"
import { CostTableHeader } from "./CostTableHeader"
import { CostTableUnassigned } from "./CostTableUnassigned"
import { box } from "./styles"
import type { ListProps } from "./types"

/** The list where there is room for its columns. */
export function CostTable({
  categories,
  unassigned,
  totalLabel,
  total,
  reserve,
  ...props
}: ListProps &
  Pick<CostOverview, "categories" | "total"> & {
    unassigned?: CostOverview["unassignedExpenses"]
    totalLabel: string
    reserve?: ReserveRowsProps
  }) {
  return (
    <div className={cn(box, "hidden @3xl:block")}>
      <Table>
        <CostTableHeader />
        {categories.map((category, index) => (
          <CostTableCategory
            key={category.id}
            category={category}
            // The last row of the table leaves the line to the ink one above the total.
            hasBottomLine={Boolean(unassigned) || Boolean(reserve) || index < categories.length - 1}
            {...props}
          />
        ))}
        {unassigned ? (
          <CostTableUnassigned
            unassigned={unassigned}
            {...props}
          />
        ) : null}
        {reserve ? (
          <ReserveTableBody
            key={reserve.reserve.id}
            {...reserve}
          />
        ) : null}
        <CostTableFooter
          label={totalLabel}
          total={total}
        />
      </Table>
    </div>
  )
}
