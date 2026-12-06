import type { ReactNode } from "react"

import { NoHealthRestrictionButton } from "@/features/health/components/NoHealthRestrictionButton"
import { NoMealRestrictionButton } from "@/features/meals/components/NoMealRestrictionButton"
import { ApplicationDetail } from "@/features/participant/components/ApplicationDetail"

/** The application page with the „I have no restriction“ answers, which belong to the meals and health features. */
export function ParticipantApplicationDetail({
  applicationId,
  boardEntry,
}: {
  applicationId: string
  boardEntry?: ReactNode
}) {
  return (
    <ApplicationDetail
      applicationId={applicationId}
      boardEntry={boardEntry}
      noRestrictionActions={{
        meals: <NoMealRestrictionButton applicationId={applicationId} />,
        health: <NoHealthRestrictionButton applicationId={applicationId} />,
      }}
    />
  )
}
