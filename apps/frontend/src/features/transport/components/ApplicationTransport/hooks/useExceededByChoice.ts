import { useQuery } from "@tanstack/react-query"

import { eventTransportQueryOptions } from "@/features/transport/api/transport"

/**
 * How far over capacity a ride would be once one more person chooses it. Only the organizer is
 * told: a participant's choice is never held back by it.
 */
export function useExceededByChoice(isOrganizer: boolean, eventId?: string) {
  const rides = useQuery({
    ...eventTransportQueryOptions(eventId ?? ""),
    enabled: isOrganizer && Boolean(eventId),
    select: (data) =>
      new Map(data.terms.flatMap((term) => term.transports).map((ride) => [ride.id, ride])),
  })
  return {
    // Saving before the capacity is known would skip the warning, so the dialog waits for it.
    isLoading: rides.isLoading,
    isFailed: rides.isError,
    exceededBy: (rideId: string, selectedRideId: string | null) =>
      // Choosing the ride the person already has changes nothing.
      rideId === selectedRideId ? 0 : (rides.data?.get(rideId)?.exceededByNextChoice ?? 0),
  }
}
