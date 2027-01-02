import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { GenderIcon } from "@/features/events/components/GenderIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"

// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-62958 (mobile 28422-64027, print 28422-64289)
export function NightlyRoomIcon({
  gender,
  isPrintOnly,
}: {
  isPrintOnly?: boolean
  gender: NonNullable<NightlyOccupancy["rooms"][number]["gender"]>
}) {
  const { roomGenderLabel } = useAssignmentLabels()
  return (
    <GenderIcon
      gender={gender}
      isPrintOnly={isPrintOnly}
      label={roomGenderLabel(gender)}
    />
  )
}
