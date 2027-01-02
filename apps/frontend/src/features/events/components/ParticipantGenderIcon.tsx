import { GenderIcon } from "@/features/events/components/GenderIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import type { Gender } from "@/features/events/lib/room-assignment-labels"

export function ParticipantGenderIcon({ gender }: { gender: Gender }) {
  const { genderLabel } = useAssignmentLabels()
  return (
    <GenderIcon
      gender={gender}
      label={genderLabel(gender)}
    />
  )
}
