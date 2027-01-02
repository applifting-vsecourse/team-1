import { buildNotification, NewNotification } from "@/modules/notifications/domain/notification"
import { TermInfo, TransportKind } from "@/modules/transport/domain/transport"

export type TransportRemoval = Pick<TermInfo, "termId" | "startsOn" | "endsOn"> & {
  kind: TransportKind
  name: string
  eventName: string
  participants: { applicationId: string; userId: string | null; name: string }[]
}

/** Everyone counts for confirmation, but only an account has a bell. */
export function decideTransportRemoval(
  ride: TransportRemoval,
  isConfirmed: boolean,
): { allowed: false; count: number } | { allowed: true; notices: (NewNotification | null)[] } {
  if (!isConfirmed && ride.participants.length > 0) {
    return { allowed: false, count: ride.participants.length }
  }
  const notices = ride.participants.map(({ userId, applicationId, name }) =>
    buildNotification({
      userId,
      applicationId,
      kind: "TRANSPORT_REMOVED",
      params: {
        eventName: ride.eventName,
        participantName: name,
        termId: ride.termId,
        termStartsOn: ride.startsOn,
        termEndsOn: ride.endsOn,
        ...(ride.kind === "SCHEDULED" ? { transportName: ride.name } : {}),
      },
    }),
  )
  return { allowed: true, notices }
}
