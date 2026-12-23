import { todayIsoInAppZone } from "@/lib/date-input"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermStatus, TermStatusDetail } from "@/features/event-overview/api/termStatus"

export const APPLICATION_DECISION_COPY = {
  CONFIRMED: { title: "confirmTitle", submit: "confirm" },
  WAITLISTED: { title: "waitlistTitle", submit: "waitlist" },
  CANCELLED: { title: "rejectTitle", submit: "rejectSubmit" },
} as const

export type DecisionTerm = TermStatusDetail & { status: "TO_EVALUATE" | "WAITLISTED" }

export type ApplicationDecisionDialogProps = {
  application: ListedApplication
  eventId: string
  hasPayments: boolean
  status: TermStatus
  onClose: () => void
}

export function canDecide<
  T extends Pick<TermStatusDetail, "status" | "startsOn"> & {
    confirmationExceedsCapacity?: boolean
  },
>(term: T, status: TermStatus): term is T & Pick<DecisionTerm, "status"> {
  return (
    term.status === "TO_EVALUATE" ||
    (status === "CONFIRMED" &&
      term.status === "WAITLISTED" &&
      term.confirmationExceedsCapacity === false &&
      term.startsOn > todayIsoInAppZone())
  )
}
