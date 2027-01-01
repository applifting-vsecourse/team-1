import { useState } from "react"

import type { CostOverview } from "@/features/economics/api/costs"
import type { CostActions } from "@/features/economics/components/CostList/types"
import type { ExpenseActions } from "@/features/economics/components/ExpenseRows/types"
import type { ReserveRowsProps } from "@/features/economics/components/ReserveRows/reserveRows"
import { useCostClosing } from "@/features/economics/hooks/useCostClosing"
import {
  itemDeletion,
  listedItems,
  type OpenCostDialog,
} from "@/features/economics/lib/cost-dialog"

/** What the rows of the cost list and of the reserve do: most of it opens a dialog of the page. */
export function useCostActions({
  eventId,
  overview,
  onOpenDialog,
}: {
  eventId: string
  overview: CostOverview | undefined
  onOpenDialog: (dialog: OpenCostDialog | null) => void
}) {
  const [isReserveOpen, setIsReserveOpen] = useState(false)
  const closing = useCostClosing(eventId)
  const reserve = overview?.reserve
  const expenseActions: ExpenseActions = {
    eventId,
    onEditExpense: (item, expense) => {
      onOpenDialog({ kind: "editExpense", item, expense })
    },
    onDeleteExpense: (item, expense) => {
      onOpenDialog({ kind: "deleteExpense", item, expense })
    },
  }
  const itemActions: CostActions = {
    ...expenseActions,
    onRecord: (item) => {
      onOpenDialog({ kind: "record", item })
    },
    onEdit: (item) => {
      onOpenDialog({ kind: "edit", item })
    },
    onDelete: (item) => {
      onOpenDialog(itemDeletion(overview, item))
    },
    onSetClosed: (item, isClosed) => {
      closing.mutate({ item, isClosed })
    },
  }
  const reserveRows: ReserveRowsProps | undefined = reserve
    ? {
        reserve,
        items: listedItems(overview),
        isOpen: isReserveOpen,
        onOpenChange: setIsReserveOpen,
        actions: {
          ...expenseActions,
          onDraw: () => {
            onOpenDialog({ kind: "record", item: null, isFromReserve: true })
          },
          onEdit: () => {
            onOpenDialog({ kind: "reserve", reserve })
          },
          onDelete: () => {
            onOpenDialog({
              kind: "deleteReserve",
              reserve: { id: reserve.id, amount: reserve.amount },
            })
          },
          onSetClosed: (isClosed) => {
            closing.mutate({ reserve, isClosed })
          },
        },
      }
    : undefined
  return { itemActions, reserveRows, setIsReserveOpen }
}
