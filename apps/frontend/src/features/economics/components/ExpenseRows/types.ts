import type { Expense, ListedCostItem } from "@/features/economics/api/costs"

export type ExpenseActions = {
  eventId: string
  onEditExpense: (item: ListedCostItem | null, expense: Expense) => void
  onDeleteExpense: (item: ListedCostItem | null, expense: Expense) => void
}

export type ExpenseRowsProps = {
  item: ListedCostItem | null
  expenses: Expense[]
  actions: ExpenseActions
}
