import type { Reserve } from "@/features/economics/api/costs"

export const draw = (
  id: string,
  amount: number,
  description: string,
  costItemId: string | null,
) => ({
  id,
  version: "v1",
  amount,
  date: "2026-11-25",
  description,
  fromReserve: true,
  costItemId,
  receipts: [],
})

export const reserveOf = (
  amount: number,
  draws: Reserve["expenses"] = [],
  isClosed = false,
): Reserve => {
  const paid = draws.reduce((sum, { amount: drawn }) => sum + drawn, 0)
  return {
    id: "reserve",
    amount,
    plan: amount,
    paid,
    forecast: isClosed ? paid : Math.max(amount, paid),
    remaining: Math.max(amount - paid, 0),
    overdrawn: Math.max(paid - amount, 0),
    closed: isClosed,
    saved: isClosed ? Math.max(amount - paid, 0) : 0,
    expenses: draws,
  }
}
