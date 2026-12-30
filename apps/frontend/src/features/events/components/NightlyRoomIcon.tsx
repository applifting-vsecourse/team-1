import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"

// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-62958 (mobile 28422-64027, print 28422-64289)
export function NightlyRoomIcon({
  gender,
}: {
  gender: NonNullable<NightlyOccupancy["rooms"][number]["gender"]>
}) {
  const { roomGenderLabel } = useAssignmentLabels()
  const label = roomGenderLabel(gender)
  return (
    <img
      className="size-5 shrink-0 dark:invert dark:print:invert-0"
      alt={label}
      title={label}
      src={gender === "FEMALE" ? "/room-female.svg" : "/room-male.svg"}
    />
  )
}
