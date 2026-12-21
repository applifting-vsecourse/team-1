import { eventKeys, organizerKeys } from "@/lib/queryKeys"

/** Keys of the events feature. Everything of one event sits under the shared `eventKeys.detail`. */
export const organizerEventKeys = {
  photo: (eventId: string) => [...eventKeys.detail(eventId), "photo"] as const,
  terms: (eventId: string) => [...eventKeys.detail(eventId), "terms"] as const,
  termCancellationStatus: (eventId: string) =>
    [...organizerEventKeys.terms(eventId), "cancellation-status"] as const,
  capacity: (eventId: string) => [...eventKeys.detail(eventId), "capacity"] as const,
  rooms: (eventId: string, termId: string) =>
    [...eventKeys.detail(eventId), "rooms", termId] as const,
  nightlyOccupancy: (eventId: string, termId: string) =>
    [...eventKeys.detail(eventId), "nightly-occupancy", termId] as const,
  roomProposal: (eventId: string) => [...eventKeys.detail(eventId), "propose-rooms"] as const,
  roomAssignments: (eventId: string, termId: string) =>
    [...eventKeys.detail(eventId), "room-assignments", termId] as const,
  roomMoveOptions: (eventId: string, termId: string, applicationTermId: string) =>
    [
      ...organizerEventKeys.roomAssignments(eventId, termId),
      "move-options",
      applicationTermId,
    ] as const,
  roomGroupOptions: (eventId: string, termId: string, roomId: string) =>
    [...organizerEventKeys.roomAssignments(eventId, termId), "group-options", roomId] as const,
  individualRequests: (eventId: string, termId: string) =>
    [...eventKeys.detail(eventId), "individual-requests", termId] as const,
  organizations: () => [...organizerKeys.all(), "organizations"] as const,
  lastOpenedEvent: () => [...organizerKeys.all(), "lastOpenedEvent"] as const,
}
