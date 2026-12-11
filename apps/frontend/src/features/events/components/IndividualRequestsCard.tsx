import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { individualRequestsQueryOptions } from "@/features/events/api/individual-requests"
import type { RoomAssignments } from "@/features/events/api/room-assignments"
import { IndividualRequestRow } from "@/features/events/components/IndividualRequestRow"

// Figma (Design system v2): Individuální požadavky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28227-46188 (360 px: 28227-46474)
// Figma (Design system v2): Vybraný termín bez požadavků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-164406 (360 px: 27282-164938)
export function IndividualRequestsCard({
  eventId,
  termId,
  assignments,
  onShowParticipant,
}: {
  eventId: string
  termId: string
  assignments: {
    data?: RoomAssignments
    isError: boolean
    error: Error | null
    refetch: () => Promise<unknown>
  }
  onShowParticipant: (id: string) => void
}) {
  const { t } = useTranslation("events")
  const query = useQuery(individualRequestsQueryOptions(eventId, termId))
  // Cached data from a failed refetch cannot establish the current room assignment.
  const failed = query.isError ? query : assignments.isError ? assignments : null
  if (failed) {
    return (
      <ErrorState
        title={t("individualRequests.loadFailed")}
        error={failed.error}
        onRetry={() => void failed.refetch()}
      />
    )
  }
  if (!query.data || !assignments.data) return <LoadingState />

  const { requests } = query.data
  const roomByParticipant = new Map(
    assignments.data.rooms.flatMap((room) =>
      room.participants.map((person) => [person.applicationTermId, room] as const),
    ),
  )
  return (
    <Card className="min-w-0 gap-0 py-0">
      <h3 className="px-4 py-4 font-semibold">{t("individualRequests.title")}</h3>
      {requests.length === 0 ? (
        <p className="border-t px-4 py-3">{t("individualRequests.none")}</p>
      ) : (
        <>
          <div
            className="hidden grid-cols-[minmax(0,5fr)_minmax(0,3fr)_auto] gap-4 border-t px-4 py-2 text-sm font-medium lg:grid"
            aria-hidden
          >
            <span>{t("individualRequests.participant")}</span>
            <span>{t("individualRequests.room")}</span>
            <span className="invisible whitespace-nowrap">
              {t("individualRequests.openApplicationShort")} {t("individualRequests.showInRooms")}
            </span>
          </div>
          <ul className="grid divide-y border-t lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_auto]">
            {requests.map((item) => (
              <IndividualRequestRow
                key={item.applicationTermId}
                item={item}
                eventId={eventId}
                room={roomByParticipant.get(item.applicationTermId)}
                onShowParticipant={onShowParticipant}
              />
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
