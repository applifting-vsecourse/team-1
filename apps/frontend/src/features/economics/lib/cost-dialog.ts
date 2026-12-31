import type { Expense, ListedCostItem } from "@/features/economics/api/costs"

export type OpenCostDialog =
  | { kind: "add" }
  | { kind: "edit" | "delete"; item: ListedCostItem }
  | { kind: "record"; item: ListedCostItem | null; isFromToolbar?: boolean }
  | { kind: "editExpense" | "deleteExpense"; item: ListedCostItem | null; expense: Expense }

/** The controls the focus goes back to after a dialog, the first one that is still there. */
export const openers = (dialog: OpenCostDialog): string[] => {
  if (dialog.kind === "add") return []
  if (!dialog.item) {
    const toolbar = "[data-expense-toolbar]"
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
