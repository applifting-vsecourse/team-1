import { normalizeName } from "@/modules/applications/domain/duplicate-application"
import {
  buildNotification,
  NewNotification,
  NotificationParams,
} from "@/modules/notifications/domain/notification"
import { toApplicationCode } from "@/modules/participants/domain/my-application"
import { TermInfo, TransportOption } from "@/modules/transport/domain/transport"

type TermParticipant = {
  transportId: string | null
  applicationId: string
  applicationNumber: number
  userId: string | null
  name: string
}

export type TransportRemoval = TermInfo &
  Pick<TransportOption, "id" | "kind" | "name" | "departurePlace" | "departureAt"> & {
    eventName: string
    termNumber: number
    hasSameDatesAsAnotherTerm: boolean
    termParticipants: TermParticipant[]
  }

const nameKey = ({ userId, name }: TermParticipant): string => `${userId}:${normalizeName(name)}`

function countNames(participants: TermParticipant[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const participant of participants) {
    if (!participant.userId) continue
    const key = nameKey(participant)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

function rideDetails(
  ride: TransportRemoval,
): Pick<NotificationParams, "transportName" | "departurePlace" | "departureAt"> {
  if (ride.kind === "OWN") return {}
  return {
    transportName: ride.name,
    ...(ride.departurePlace ? { departurePlace: ride.departurePlace } : {}),
    ...(ride.departureAt ? { departureAt: ride.departureAt.toISOString() } : {}),
  }
}

/** Everyone counts for confirmation, but only an account has a bell. */
export function decideTransportRemoval(
  ride: TransportRemoval,
  isConfirmed: boolean,
): { allowed: false; count: number } | { allowed: true; notices: (NewNotification | null)[] } {
  const affected = ride.termParticipants.filter(({ transportId }) => transportId === ride.id)
  if (!isConfirmed && affected.length > 0) {
    return { allowed: false, count: affected.length }
  }
  const termName = ride.termName?.trim().replace(/\s+/g, " ")
  const details = rideDetails(ride)
  const counts = countNames(ride.termParticipants)
  const notices = affected.map((participant) => {
    const hasNamesake = (counts.get(nameKey(participant)) ?? 0) > 1
    return buildNotification({
      userId: participant.userId,
      applicationId: participant.applicationId,
      kind: "TRANSPORT_REMOVED",
      params: {
        eventName: ride.eventName,
        participantName: participant.name,
        ...(hasNamesake
          ? { applicationCode: toApplicationCode(ride.eventName, participant.applicationNumber) }
          : {}),
        termId: ride.termId,
        ...(termName ? { termName } : {}),
        ...(ride.hasSameDatesAsAnotherTerm ? { termNumber: ride.termNumber } : {}),
        termStartsOn: ride.startsOn,
        termEndsOn: ride.endsOn,
        ...details,
      },
    })
  })
  return { allowed: true, notices }
}
