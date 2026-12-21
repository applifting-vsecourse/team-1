import { useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { saveRoomGroup, type RoomGroupOptions } from "@/features/events/api/room-assignments"
import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import { participantName } from "@/features/events/components/room-assignment-labels"
import { joinList } from "@/features/events/components/room-assignment-terms"
import { RoomGroupConfirmation } from "@/features/events/components/RoomGroupConfirmation"
import type { RoomGroupDialogProps } from "@/features/events/components/RoomGroupDialog"
import { RoomGroupPicker } from "@/features/events/components/RoomGroupPicker"
import {
  defaultGroupSelection,
  groupCommand,
  groupTerms,
  selectedDestinations,
} from "@/features/events/lib/room-group-selection"

export function LoadedRoomGroup({
  options: loadedOptions,
  ...props
}: RoomGroupDialogProps & { options: RoomGroupOptions }) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  // Keep the choices and confirmations tied to the snapshot the organizer opened.
  const [options] = useState(loadedOptions)
  const terms = groupTerms(options)
  const [checked, setChecked] = useState(() => new Set(defaultGroupSelection(terms)))
  const [step, setStep] = useState<"pick" | "lock" | "beds">("pick")
  const isClosing = useRef(false)
  const destinations = selectedDestinations(terms, checked)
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
  const mutation = useMutation({
    mutationFn: () =>
      saveRoomGroup(props.eventId, props.termId, props.roomId, groupCommand(destinations)),
    onSuccess: () => {
      const ids = new Set(
        destinations.flatMap(({ people }) => people.map(({ applicationId }) => applicationId)),
      )
      const names = joinList(
        options.participants
          .filter(({ applicationId }) => ids.has(applicationId))
          .map(participantName),
        t("roomAssignments.and"),
      )
      notify.success(
        t("roomGroup.success"),
        t("roomGroup.successDetail", {
          names,
          room: props.roomName,
          terms: t("roomGroup.termContext", { count: destinations.length }),
        }),
      )
      close()
      void client.invalidateQueries({ queryKey: eventKeys.detail(props.eventId) })
    },
  })
  const advance = () => {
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
        isPending={mutation.isPending}
        error={mutation.error}
        onCloseAutoFocus={restoreFocus}
        onNext={advance}
        onBack={() => {
          mutation.reset()
          setStep(step === "beds" && hasLocks ? "lock" : "pick")
        }}
      />
    )
  }
  return (
    <RoomGroupPicker
      {...props}
      participantNames={options.participants.map(participantName).join(", ")}
      terms={terms}
      destinations={destinations}
      checked={checked}
      isPending={mutation.isPending}
      isConfirmationNeeded={hasLocks || hasExtraBeds}
      error={
        mutation.error && (
          <AssignmentSaveError
            error={mutation.error}
            hasMoreTerms
          />
        )
      }
      onClose={close}
      onCloseAutoFocus={restoreFocus}
      onToggle={(id, isChecked) => {
        mutation.reset()
        setChecked((current) => {
          const next = new Set(current)
          if (isChecked) next.add(id)
          else next.delete(id)
          return next
        })
      }}
      onSubmit={advance}
    />
  )
}
