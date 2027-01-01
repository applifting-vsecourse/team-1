import { TableBody, TableCell, TableHead, TableRow } from "@/components/ui/table"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"
import { amountCell } from "@/features/economics/components/CostRowParts/costRow"

import { CostTableItem } from "./CostTableItem"
import type { ListProps } from "./types"

export function CostTableCategory({
  category,
  hasBottomLine,
  ...props
}: ListProps & { category: CostOverview["categories"][number]; hasBottomLine: boolean }) {
  return (
    <TableBody
      // The last row of the table leaves the line to the ink one above the total.
      className={cn(hasBottomLine && "[&_tr:last-child]:border-b")}
    >
      <TableRow className="h-10 bg-wash font-semibold hover:bg-wash">
        <TableHead
          scope="rowgroup"
          colSpan={5}
          className="pr-2 pl-4 font-semibold whitespace-normal"
        >
          {category.name}
        </TableHead>
        <TableCell className={amountCell}>{formatCzk(category.forecast)}</TableCell>
        <TableCell />
      </TableRow>
      {category.items.map((row) => (
        <CostTableItem
          key={row.id}
          item={{ ...row, categoryId: category.id, categoryName: category.name }}
          {...props}
        />
      ))}
    </TableBody>
  )
}
