import type { ListedApplication } from "@/features/event-overview/api/applications"

/** The status next to an overpayment: paid when something was due, else nothing due. */
export const settledPaymentStatus = (
  status: ListedApplication["paymentStatus"],
  dueCzk: number,
): Exclude<ListedApplication["paymentStatus"], "OVERPAID"> =>
  status === "OVERPAID" ? (dueCzk > 0 ? "PAID" : "NOTHING_DUE") : status
