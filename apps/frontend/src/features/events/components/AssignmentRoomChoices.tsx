import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { freeBedCount, sortRoomsForAssignment } from "@/features/events/lib/room-assignment-labels"

export function AssignmentRoomChoices({
  rooms,
  gender,
  currentRoomId,
  selectedRoomId,
  isMove,
  isDisabled = false,
  onSelect,
}: {
  rooms: AssignmentRoom[]
  gender: "FEMALE" | "MALE"
  currentRoomId: string | null
  selectedRoomId: string
  isMove: boolean
  isDisabled?: boolean
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation("events")
  const { freeBedsLabel } = useAssignmentLabels()
  const offered = useMemo(() => sortRoomsForAssignment(rooms, gender), [rooms, gender])
  const washBadge = isMove ? "border-transparent bg-wash" : undefined
  return (
    <RadioGroup
      aria-label={t("roomAssignments.roomChoice")}
      disabled={isDisabled}
      value={selectedRoomId}
      onValueChange={onSelect}
      className="gap-2"
    >
      {offered.map((room) => {
        const isCurrent = room.id === currentRoomId
        const isFull = freeBedCount(room) === 0
        const isSelected = room.id === selectedRoomId
        return (
          <div
            key={room.id}
            className={cn(
              "flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-base font-normal",
              isMove && "min-h-15.5 rounded-md",
              (isCurrent || isFull) &&
                (isMove ? "bg-wash text-muted-foreground" : "bg-muted text-muted-foreground"),
              isSelected && "border-primary",
              isSelected && (isMove || !isFull) && "bg-accent text-accent-foreground",
            )}
          >
            <Label
              htmlFor={`assign-room-${room.id}`}
              className="min-w-0 flex-1 gap-3 text-base font-normal"
            >
              <RadioGroupItem
                id={`assign-room-${room.id}`}
                value={room.id}
                disabled={isCurrent}
              />
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium break-words">{room.name}</span>
                {room.individual ? (
                  <Badge variant="secondary">{t("rooms.individual")}</Badge>
                ) : null}
                {room.extraBeds > 0 ? (
                  <Badge
                    variant="info"
                    className={washBadge}
                  >
                    {t("roomAssignments.extraBeds", { count: room.extraBeds })}
                  </Badge>
                ) : null}
              </span>
              <Badge
                variant={isCurrent || isFull ? "secondary" : "success"}
                className={isCurrent || isFull ? washBadge : undefined}
              >
                {isCurrent ? t("roomAssignments.currentBadge") : freeBedsLabel(room)}
              </Badge>
            </Label>
            {room.gender ? <NightlyRoomIcon gender={room.gender} /> : null}
          </div>
        )
      })}
    </RadioGroup>
  )
}
