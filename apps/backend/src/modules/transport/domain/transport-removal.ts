import { buildNotification, NewNotification } from "@/modules/notifications/domain/notification"
import { TermInfo, TransportKind } from "@/modules/transport/domain/transport"

export type TransportRemoval = TermInfo & {
  kind: TransportKind
  name: string
  eventName: string
  termNumber: number
  otherTermNamesOnSameDates: (string | null)[]
  participants: { applicationId: string; userId: string | null; name: string }[]
}

// The bell collapses whitespace, so spacing alone cannot distinguish two terms.
const displayedTermName = (name: string | null): string => name?.trim().replace(/\s+/g, " ") ?? ""

/** Everyone counts for confirmation, but only an account has a bell. */
export function decideTransportRemoval(
  ride: TransportRemoval,
  isConfirmed: boolean,
): { allowed: false; count: number } | { allowed: true; notices: (NewNotification | null)[] } {
  if (!isConfirmed && ride.participants.length > 0) {
    return { allowed: false, count: ride.participants.length }
  }
  const termName = displayedTermName(ride.termName)
  const needsNumber = ride.otherTermNamesOnSameDates.some(
    (name) => displayedTermName(name) === termName,
  )
  const notices = ride.participants.map(({ userId, applicationId, name }) =>
    buildNotification({
      userId,
      applicationId,
      kind: "TRANSPORT_REMOVED",
      params: {
        eventName: ride.eventName,
        participantName: name,
        termId: ride.termId,
        ...(termName ? { termName } : {}),
        ...(needsNumber ? { termNumber: ride.termNumber } : {}),
        termStartsOn: ride.startsOn,
        termEndsOn: ride.endsOn,
        ...(ride.kind === "SCHEDULED" ? { transportName: ride.name } : {}),
      },
    }),
  )
  return { allowed: true, notices }
}
