import { GenderIcon } from "@/features/events/components/GenderIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import type { Gender } from "@/features/events/lib/room-assignment-labels"

export function ParticipantGenderIcon({ gender }: { gender: Gender }) {
  const { genderLabel } = useAssignmentLabels()
  const label = genderLabel(gender)
  return (
    <span
      className="shrink-0"
      title={label}
    >
      <GenderIcon
        gender={gender}
        label={label}
      />
    </span>
  )
}
