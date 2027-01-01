import type {
  CostOverview,
  Expense,
  ListedCostItem,
  OriginalReserve,
} from "@/features/economics/api/costs"

/** The „⋯“ of the toolbar, which holds the actions that have no button of their own. */
export const TOOLBAR_MENU = '[data-cost-toolbar] button[aria-haspopup="menu"]'

export type OpenCostDialog =
  | { kind: "add" }
  | { kind: "edit" | "delete"; item: ListedCostItem }
  | {
      kind: "record"
      item: ListedCostItem | null
      isFromToolbar?: boolean
      isFromReserve?: boolean
    }
  | { kind: "reserve"; reserve?: OriginalReserve }
  | { kind: "deleteReserve"; reserve: OriginalReserve }
  | { kind: "editExpense" | "deleteExpense"; item: ListedCostItem | null; expense: Expense }

/** The items of all categories, each with its category. */
export const listedItems = (overview: CostOverview | undefined): ListedCostItem[] =>
  overview?.categories.flatMap(({ id, name, items }) =>
    items.map((item) => ({ ...item, categoryId: id, categoryName: name })),
  ) ?? []

/** The deletion of an item as it is now; none when the item is gone meanwhile. */
export const itemDeletion = (
  overview: CostOverview | undefined,
  target: ListedCostItem,
): OpenCostDialog | null => {
  // An expense may have moved between the item and the reserve while the edit form was open.
  const item = listedItems(overview).find(({ id }) => id === target.id)
  return item ? { kind: "delete", item } : null
}

/** The controls the focus goes back to after a dialog, the first one that is still there. */
export const openers = (dialog: OpenCostDialog, isDesktop: boolean): string[] => {
  if (dialog.kind === "add") return []
  if (dialog.kind === "reserve" || dialog.kind === "deleteReserve") {
    return ["[data-reserve-menu]", TOOLBAR_MENU]
  }
  if (dialog.kind === "record" && dialog.isFromReserve) {
    return ["[data-reserve-record]", "[data-reserve-menu]"]
  }
  if ("expense" in dialog && dialog.expense.fromReserve) {
    const action = dialog.kind === "editExpense" ? "data-cost-expense" : "data-cost-expense-delete"
    return [`[${action}="${dialog.expense.id}"]`, "[data-reserve-menu]"]
  }
  if (!dialog.item) {
    const toolbar = isDesktop ? "[data-expense-toolbar]" : TOOLBAR_MENU
    if (!("expense" in dialog)) {
      return dialog.kind === "record" && dialog.isFromToolbar
        ? [toolbar]
        : ["[data-expense-unassigned-menu]", "[data-expense-unassigned]", toolbar]
    }
    const action = dialog.kind === "editExpense" ? "data-cost-expense" : "data-cost-expense-delete"
    return [`[${action}="${dialog.expense.id}"]`, "[data-expense-unassigned]", toolbar]
  }
  const item = `[data-cost-item="${dialog.item.id}"]`
  if (dialog.kind === "edit" || dialog.kind === "delete") return [item]
  const record = `[data-cost-record="${dialog.item.id}"]`
  if (!("expense" in dialog)) return [record, item]
  const control = dialog.kind === "editExpense" ? "data-cost-expense" : "data-cost-expense-delete"
  return [`[${control}="${dialog.expense.id}"]`, record, item]
}
