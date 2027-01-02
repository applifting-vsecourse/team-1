import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

import { termLine } from "@/features/events/lib/room-assignment-terms"
import type { GroupTerm } from "@/features/events/lib/room-group-selection"

// Figma: Další termíny účastníků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-68319
export function RoomGroupTerm({
  isTermSelected,
  onToggleTerm,
  isTermStep,
  term,
  checked,
  extraBeds,
  onToggle,
}: {
  isTermSelected: boolean
  onToggleTerm: (isSelected: boolean) => void
  isTermStep: boolean
  term: GroupTerm
  checked: ReadonlySet<string>
  extraBeds: number
  onToggle: (id: string, isChecked: boolean) => void
}) {
  const { t } = useTranslation("events")
  const { room, people } = term
  const isFull = room && room.freeBeds <= 0
  const TermHeading = isTermStep ? "label" : "div"
  return (
    <fieldset
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-md border border-border p-3",
        !room && "bg-secondary text-muted-foreground",
      )}
    >
      <legend className="sr-only">
        {termLine(term)} {term.name}
      </legend>
      <div className="flex items-start justify-between gap-2">
        <TermHeading
          className={cn("flex items-start gap-2", isTermStep && room && "cursor-pointer")}
        >
          {isTermStep && (
            <Checkbox
              disabled={!room}
              checked={isTermSelected}
              aria-label={termLine(term) + " " + (term.name ?? "")}
              onCheckedChange={(value) => onToggleTerm(value === true)}
            />
          )}
          <span className="text-sm font-medium">
            {termLine(term)}
            {term.name ? ` · ${term.name}` : ""}
          </span>
        </TermHeading>
        {room && (
          <Badge variant={isFull ? "default" : "positive"}>
            {isFull
              ? t("roomAssignments.full")
              : t("roomAssignments.freeBeds", { count: room.freeBeds })}
          </Badge>
        )}
      </div>
      {isTermStep && (
        <p className="text-sm text-muted-foreground">
          {t("roomGroup.attending", { names: people.map(({ name }) => name).join(", ") })}
        </p>
      )}
      {!room && <p className="text-sm">{t("roomGroup.missing")}</p>}
      {isFull && (
        <p className="text-sm text-muted-foreground">
          {extraBeds ? t("roomGroup.addedBeds", { count: extraBeds }) : t("roomGroup.eachExtra")}
        </p>
      )}
      {room?.isLocked && (
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Lock
            className="mt-1 size-4 shrink-0"
            aria-hidden
          />
          {t("roomGroup.lockedDestination", { room: room.name })}
        </p>
      )}
      {!isTermStep &&
        people.map(({ id, name, roomAssignment }) => (
          <label
            key={id}
            className={cn("flex items-start gap-3 text-base", room && "cursor-pointer")}
          >
            <Checkbox
              checked={checked.has(id)}
              disabled={!room}
              onCheckedChange={(value) => onToggle(id, value === true)}
              aria-label={name}
              aria-describedby={room ? `group-room-${id}` : undefined}
            />
            <span>
              {name}
              {room && (
                <span
                  id={`group-room-${id}`}
                  className="block text-sm text-muted-foreground"
                >
                  {roomAssignment
                    ? t("roomGroup.currentRoom", { room: roomAssignment.room.name })
                    : t("roomGroup.noRoom")}
                  {roomAssignment && (roomAssignment.isLocked || roomAssignment.room.isLocked)
                    ? ` · ${t("roomGroup.lockedMove")}`
                    : ""}
                </span>
              )}
            </span>
          </label>
        ))}
    </fieldset>
  )
}
