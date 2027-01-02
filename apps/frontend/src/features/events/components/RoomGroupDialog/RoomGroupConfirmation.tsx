import { useTranslation } from "react-i18next"

import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"
import { joinList, termLine } from "@/features/events/lib/room-assignment-terms"
import type { GroupDestination } from "@/features/events/lib/room-group-selection"

// Figma: Potvrzení zamčeného pokoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-72808
export function RoomGroupConfirmation({
  step,
  roomName,
  destinations,
  isPending,
  error,
  reloadLabel,
  onNext,
  onBack,
  onCloseAutoFocus,
}: {
  step: "lock" | "beds"
  roomName: string
  destinations: GroupDestination[]
  isPending: boolean
  error: Error | null
  reloadLabel?: string
  onNext: () => void
  onBack: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("events")
  const beds = destinations.filter(({ extraBeds }) => extraBeds > 0)
  const locks = destinations.filter(
    ({ lockedRooms, people }) =>
      lockedRooms.size > 0 || people.some(({ roomAssignment }) => roomAssignment?.isLocked),
  )
  const singleRoomName =
    locks.length === 1 && locks[0]?.lockedRooms.size === 1
      ? [...locks[0].lockedRooms.values()][0]
      : undefined
  return (
    <RoomAssignmentConfirmation
      isRoomLock={step === "lock"}
      title={
        step === "lock"
          ? singleRoomName
            ? t("roomGroup.lockTitle", { room: singleRoomName })
            : t("roomGroup.locksTitle")
          : t("extraBedDialog.titleTerms", { room: roomName })
      }
      description={
        <span className="flex flex-col gap-2">
          {step === "lock"
            ? locks.map((term) => (
                <span key={term.termId}>
                  {t("roomGroup.confirmMove", {
                    term: termLine(term),
                    names: joinList(
                      term.people.map(({ name }) => name),
                      t("roomAssignments.and"),
                    ),
                    room: roomName,
                  })}
                  {term.lockedRooms.size > 0 &&
                    ` ${t("roomGroup.roomsStayLocked", {
                      count: term.lockedRooms.size,
                      rooms: joinList([...term.lockedRooms.values()], t("roomAssignments.and")),
                    })}`}
                  {term.people.some(({ roomAssignment }) => roomAssignment?.isLocked) &&
                    ` ${t("roomGroup.confirmAssignmentLock")}`}
                </span>
              ))
            : beds.map((term) => (
                <span key={term.termId}>
                  {t("roomGroup.bedsSummary", {
                    term: termLine(term),
                    beds: t("roomGroup.beds", { count: term.extraBeds }),
                  })}
                </span>
              ))}
        </span>
      }
      action={reloadLabel ?? t(step === "beds" ? "extraBedDialog.confirm" : "roomAssignments.save")}
      onConfirm={onNext}
      onClose={onBack}
      isPending={isPending}
      onCloseAutoFocus={onCloseAutoFocus}
      error={
        error && (
          <AssignmentSaveError
            error={error}
            hasMoreTerms
          />
        )
      }
    />
  )
}
