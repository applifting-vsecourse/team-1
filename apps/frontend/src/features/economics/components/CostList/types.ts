import type { ListedCostItem } from "@/features/economics/api/costs"
import type { ExpenseActions } from "@/features/economics/components/ExpenseRows/types"

export type CostActions = ExpenseActions & {
  onRecord: (item: ListedCostItem | null) => void
  onEdit: (item: ListedCostItem) => void
  onDelete: (item: ListedCostItem) => void
  /** Closes the item, or reopens it (D-212). */
  onSetClosed: (item: ListedCostItem, isClosed: boolean) => void
}

export type ListProps = {
  /** Ids of the opened items. */
  openIds: ReadonlySet<string>
  onOpenChange: (itemId: string, isOpen: boolean) => void
  actions: CostActions
}
