import { formatCzk } from "@/lib/money"

import type { ListedCostItem } from "@/features/economics/api/costs"

/** How much closing the item changes the costs of the event: it then counts only what was paid (D-212). */
export const closingChange = ({ plan, paid }: Pick<ListedCostItem, "plan" | "paid">) =>
  paid - Math.max(plan, paid)

/** A change of the costs for a toast: `+410 Kč`, `−410 Kč` (the minus of the design), or 0. */
export const signedCzk = (change: number) =>
  change < 0 ? `−${formatCzk(-change)}` : `+${formatCzk(change)}`
