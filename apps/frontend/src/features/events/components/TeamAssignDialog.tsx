import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { apiErrorCode } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"
import { cn } from "@/lib/utils"

import {
  setTeamBed,
  type AssignmentRoom,
  type AssignmentTeamMember,
} from "@/features/events/api/room-assignments"
import {
  freeBedCount,
  sortRoomsForAssignment,
  useAssignmentLabels,
} from "@/features/events/components/room-assignment-labels"

/**
 * Puts a member of the organizing team into a room, or moves them. A room without a free bed is
 * refused until the organizer confirms the warning; nobody else is moved.
 */
export function TeamAssignDialog({
  eventId,
  termId,
  member,
  currentRoomId,
  rooms,
  onClose,
}: {
  eventId: string
  termId: string
  member: AssignmentTeamMember
  currentRoomId: string | null
  rooms: AssignmentRoom[]
  onClose: () => void
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  const { genderLabel, roomGenderLabel, freeBedsLabel } = useAssignmentLabels()
  const [selectedId, setSelectedId] = useState("")
  const mutation = useMutation({
    mutationFn: (isConfirmed: boolean) =>
      setTeamBed(eventId, termId, member.teamMemberTermId, selectedId, isConfirmed),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      onClose()
    },
  })
  const isConfirmationNeeded = apiErrorCode(mutation.error) === "TEAM_BED_OVER_CAPACITY"
  const offered = sortRoomsForAssignment(rooms, member.gender)
  const isMove = currentRoomId !== null
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-hidden bg-card p-4 sm:max-w-160 sm:p-6">
        <DialogTitle className="pr-10">
          {t(isMove ? "roomAssignments.teamMoveTitle" : "roomAssignments.teamAssignTitle")}
        </DialogTitle>
        <DialogDescription className="text-base">
          {t("roomAssignments.teamDescription", { name: member.name })}
        </DialogDescription>
        <div className="flex flex-col gap-0.5 rounded-lg border border-border px-3 py-2.5">
          <span className="text-sm font-medium break-words">{member.name}</span>
          <span className="text-sm text-muted-foreground">
            {genderLabel(member.gender)} · {member.function}
          </span>
        </div>
        <RadioGroup
          aria-label={t("roomAssignments.roomChoice")}
          value={selectedId}
          onValueChange={(id) => {
            setSelectedId(id)
            mutation.reset()
          }}
          className="min-h-0 flex-1 gap-2 overflow-y-auto overscroll-contain"
        >
          {offered.map((room) => {
            const isCurrent = room.id === currentRoomId
            const isFull = freeBedCount(room) === 0
            return (
              <Label
                key={room.id}
                htmlFor={`team-room-${room.id}`}
                className={cn(
                  "flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-base font-normal",
                  (isCurrent || isFull) && "bg-muted text-muted-foreground",
                  room.id === selectedId && "border-primary bg-accent text-accent-foreground",
                )}
              >
                <RadioGroupItem
                  id={`team-room-${room.id}`}
                  value={room.id}
                  disabled={isCurrent}
                />
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium break-words">{room.name}</span>
                  {room.gender ? (
                    <Badge variant="secondary">{roomGenderLabel(room.gender)}</Badge>
                  ) : null}
                </span>
                <span className="text-sm whitespace-nowrap">{freeBedsLabel(room)}</span>
              </Label>
            )
          })}
        </RadioGroup>
        {isConfirmationNeeded ? (
          <p
            role="alert"
            className="rounded-lg border border-status-warning bg-status-warning-bg px-3 py-2 text-sm"
          >
            {t("roomAssignments.teamOverCapacity")}
          </p>
        ) : mutation.isError ? (
          <ErrorState
            title={t("roomAssignments.loadFailed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t("roomAssignments.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!selectedId || mutation.isPending}
            onClick={() => mutation.mutate(isConfirmationNeeded)}
          >
            {isConfirmationNeeded ? t("roomAssignments.teamConfirm") : t("roomAssignments.assign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
