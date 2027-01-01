import type { ListedCostItem, Reserve, ReserveExpense } from "@/features/economics/api/costs"
import type { ExpenseActions } from "@/features/economics/components/ExpenseRows/types"

export type ReserveActions = ExpenseActions & {
  /** Opens „Zapsat výdaj“ without an item and with the reserve ticked. */
  onDraw: () => void
  onEdit: () => void
  onDelete: () => void
  /** Closes the reserve, or reopens it (D-212). */
  onSetClosed: (isClosed: boolean) => void
}

export type ReserveRowsProps = {
  reserve: Reserve
  /** The items of the event: a draw for one of them opens in its dialog. */
  items: ListedCostItem[]
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  actions: ReserveActions
}

export const itemOf = (items: ListedCostItem[], draw: ReserveExpense) =>
  items.find(({ id }) => id === draw.costItemId) ?? null
