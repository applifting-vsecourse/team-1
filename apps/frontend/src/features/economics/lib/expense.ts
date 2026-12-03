import { formatDate } from "@/lib/date"

import type { Expense } from "@/features/economics/api/costs"

/** What an expense is called in the labels of its controls: its description, or else its day. */
export const expenseName = ({ description, date }: Expense) => description ?? formatDate(date)

export const UNASSIGNED_EXPENSES = "unassigned-expenses"
