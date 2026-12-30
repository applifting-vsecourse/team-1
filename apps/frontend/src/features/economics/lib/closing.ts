import { formatCzk } from "@/lib/money"

/** How much closing an item or the reserve changes the costs of the event: it then counts only what was paid (D-212). */
export const closingChange = ({ plan, paid }: { plan: number; paid: number }) =>
  paid - Math.max(plan, paid)

/** A change of the costs for a toast: `+410 Kč`, `−410 Kč` (the minus of the design), or 0. */
export const signedCzk = (change: number) =>
  change < 0 ? `−${formatCzk(-change)}` : `+${formatCzk(change)}`
