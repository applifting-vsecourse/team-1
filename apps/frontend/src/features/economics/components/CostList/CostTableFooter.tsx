import { TableCell, TableFooter, TableRow } from "@/components/ui/table"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { amountCell } from "@/features/economics/components/CostRowParts/costRow"

export function CostTableFooter({ label, total }: { label: string; total: CostOverview["total"] }) {
  return (
    <TableFooter className="border-border-strong bg-wash">
      <TableRow className="h-13 hover:bg-wash">
        <TableCell
          colSpan={2}
          className="pr-2 pl-4 text-base font-semibold"
        >
          {label}
        </TableCell>
        <TableCell className={amountCell}>{formatCzk(total.plan)}</TableCell>
        <TableCell className={amountCell}>{formatCzk(total.paid)}</TableCell>
        <TableCell />
        <TableCell className={amountCell}>{formatCzk(total.forecast)}</TableCell>
        <TableCell />
      </TableRow>
    </TableFooter>
  )
}
