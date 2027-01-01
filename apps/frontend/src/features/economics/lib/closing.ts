import { formatCzk } from "@/lib/money"

/** A change of the costs for a toast: `+410 Kč`, `−410 Kč` (the minus of the design), or 0. */
export const signedCzk = (change: number) =>
  change < 0 ? `−${formatCzk(-change)}` : `+${formatCzk(change)}`
