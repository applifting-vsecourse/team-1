import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert } from "@/components/ui/alert"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  acknowledgeRoomRequirementsWarnings,
  type AssignmentRoom,
} from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/components/room-assignment-labels"

export function hasRoomRequirementsWarning(room: AssignmentRoom): boolean {
  return room.participants.some(
    (participant) => participant.isLocked && participant.requirementsWarning,
  )
}

// Figma: Rozřazování · změna požadavků zamčeného účastníka (Beru na vědomí) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28126-25702 (360 px: 28126-26289, po potvrzení: 28331-239383 / 28331-239843)
// Figma: Pokoje · změna požadavků zamčeného účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28233-37637 (360 px: 28233-38386)
export function RoomRequirementsWarning({
  term,
  room,
  canAcknowledge = true,
}: {
  term: { eventId: string; termId: string }
  room: AssignmentRoom
  canAcknowledge?: boolean
}) {
  const { t } = useTranslation("events", { keyPrefix: "roomRequirementsWarning" })
  const client = useQueryClient()
  const changes = room.participants.flatMap((participant) => {
    const warning = participant.requirementsWarning
    if (!participant.isLocked || !warning) return []

    const key = warning.roommateWishesChanged
      ? warning.individualAccommodationChanged
        ? "bothChanged"
        : "roommateWishesChanged"
      : "individualAccommodationChanged"
    return [
      {
        applicationTermId: participant.applicationTermId,
        warningId: warning.id,
        message: t(key, {
          name: participantName(participant),
          context: participant.gender === "FEMALE" ? "female" : undefined,
        }),
      },
    ]
  })
  const acknowledge = useMutation({
    mutationFn: () =>
      acknowledgeRoomRequirementsWarnings(
        term.eventId,
        term.termId,
        changes.map(({ applicationTermId, warningId }) => ({ applicationTermId, warningId })),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: eventKeys.detail(term.eventId) }),
    onError: () => notify.error(t("acknowledgeFailed")),
  })
  const [first, ...others] = changes
  if (!first) return null

  return (
    <Alert
      variant="warning"
      className="gap-y-2 sm:has-[>svg]:grid-cols-[1.25rem_minmax(0,1fr)_auto] print:hidden"
    >
      <AlertTriangle aria-hidden />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-base font-semibold">{first.message}</p>
        <p>
          {others.map((change) => change.message).join(" ")}
          {others.length > 0 ? " " : null}
          {t(changes.length === 1 ? "oneLockRemains" : "locksRemain", { room: room.name })}
        </p>
      </div>
      {canAcknowledge ? (
        <PendingButton
          className="col-start-2 justify-self-start max-sm:min-h-control sm:col-start-3"
          type="button"
          variant="outline"
          isPending={acknowledge.isPending}
          onClick={() => acknowledge.mutate()}
        >
          {t("acknowledge")}
        </PendingButton>
      ) : null}
    </Alert>
  )
}
