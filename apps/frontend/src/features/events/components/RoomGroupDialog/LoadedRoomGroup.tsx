import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"

import type { RoomGroupOptions } from "@/features/events/api/room-assignments"
import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import { useRoomGroupSteps } from "@/features/events/components/RoomGroupDialog/hooks/useRoomGroupSteps"
import { useSaveRoomGroup } from "@/features/events/components/RoomGroupDialog/hooks/useSaveRoomGroup"
import { RoomGroupConfirmation } from "@/features/events/components/RoomGroupDialog/RoomGroupConfirmation"
import type { RoomGroupDialogProps } from "@/features/events/components/RoomGroupDialog/RoomGroupDialog"
import { RoomGroupPicker } from "@/features/events/components/RoomGroupDialog/RoomGroupPicker"
import { participantName } from "@/features/events/lib/room-assignment-labels"
import { groupTerms } from "@/features/events/lib/room-group-selection"

export function LoadedRoomGroup({
  options: loadedOptions,
  onReload,
  ...props
}: RoomGroupDialogProps & { options: RoomGroupOptions; onReload: () => Promise<void> }) {
  const { t } = useTranslation("events")
  // Keep the choices and confirmations tied to the snapshot the organizer opened.
  const [options] = useState(loadedOptions)
  const terms = groupTerms(options)
  const picker = useRoomGroupSteps(terms)
  const { destinations } = picker
  const [step, setStep] = useState<"pick" | "lock" | "beds">("pick")
  const isClosing = useRef(false)
  const hasLocks = destinations.some(
    ({ lockedRooms, people }) =>
      lockedRooms.size > 0 || people.some(({ roomAssignment }) => roomAssignment?.isLocked),
  )
  const hasExtraBeds = destinations.some(({ extraBeds }) => extraBeds > 0)
  const close = () => {
    isClosing.current = true
    props.onClose()
  }
  const restoreFocus = (event: Event) => {
    if (isClosing.current) props.onCloseAutoFocus(event)
    else event.preventDefault()
  }
  const mutation = useSaveRoomGroup({
    eventId: props.eventId,
    termId: props.termId,
    roomId: props.roomId,
    roomName: props.roomName,
    participants: options.participants,
    destinations,
    onSaved: close,
  })
  const [isReloading, setIsReloading] = useState(false)
  const errorCode = apiErrorCode(mutation.error)
  const shouldReload = errorCode === "ROOM_FULL" || errorCode === "ROOM_MOVE_OUTDATED"
  const error = mutation.error && (
    <AssignmentSaveError
      error={
        errorCode === "ROOM_MOVE_OUTDATED" ? new Error(t("roomGroup.outdated")) : mutation.error
      }
      hasMoreTerms
    />
  )
  const advance = () => {
    if (shouldReload) {
      setIsReloading(true)
      void onReload().finally(() => setIsReloading(false))
      return
    }
    if (step === "pick" && hasLocks) setStep("lock")
    else if (step !== "beds" && hasExtraBeds) setStep("beds")
    else mutation.mutate()
  }
  if (step !== "pick") {
    return (
      <RoomGroupConfirmation
        step={step}
        roomName={props.roomName}
        destinations={destinations}
        isPending={mutation.isPending || isReloading}
        error={error}
        reloadLabel={shouldReload ? t("roomGroup.reload") : undefined}
        onCloseAutoFocus={restoreFocus}
        onNext={advance}
        onBack={() => {
          if (shouldReload) setStep("pick")
          else {
            mutation.reset()
            setStep(step === "beds" && hasLocks ? "lock" : "pick")
          }
        }}
      />
    )
  }
  return (
    <RoomGroupPicker
      {...props}
      participantNames={options.participants.map(participantName).join(", ")}
      picker={{
        ...picker,
        toggleTerm: (id, isSelected) => {
          // A stale snapshot still needs to be reloaded before it can be saved.
          if (mutation.isPending || isReloading) return
          if (mutation.isError && !shouldReload) mutation.reset()
          picker.toggleTerm(id, isSelected)
        },
      }}
      isPending={mutation.isPending || isReloading}
      isConfirmationNeeded={hasLocks || hasExtraBeds}
      error={error}
      reloadLabel={shouldReload ? t("roomGroup.reload") : undefined}
      onClose={close}
      onCloseAutoFocus={restoreFocus}
      onToggle={(id, isChecked) => {
        if (mutation.isPending || isReloading) return
        if (mutation.isError && !shouldReload) mutation.reset()
        picker.togglePerson(id, isChecked)
      }}
      onSubmit={advance}
    />
  )
}
