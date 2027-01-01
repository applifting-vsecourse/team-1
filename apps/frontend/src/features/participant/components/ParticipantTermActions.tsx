import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { MyApplication } from "@/features/participant/api/applications"
import { participantChangeRequestsQueryOptions } from "@/features/participant/api/changeRequests"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"

// Figma (Design system v2): Detail přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15649-211 (mobile: 15649-293)
export function ParticipantTermActions({
  application,
  onStart,
  className,
}: {
  application: MyApplication
  onStart: (mode: ChangeMode) => void
  /** `contents` lets the buttons join a button row of the parent. */
  className?: string
}) {
  const { t } = useTranslation("participant")
  const requests = useQuery(participantChangeRequestsQueryOptions(application.id))
  if (
    !application.terms.some((term) => term.status !== "CANCELLED" && term.status !== "ARCHIVED")
  ) {
    return null
  }
  const isPendingRequest = requests.data?.some((request) => request.status === "PENDING") ?? false
  return (
    // Actions in the head of the terms section (Figma 27649:35098); 44 px per DESIGN.md, not the drawn 40.
    <div className={cn("flex flex-wrap gap-2", className)}>
      <Button
        variant="outline"
        size="lg"
        disabled={requests.isPending || requests.isError || isPendingRequest}
        onClick={() => onStart("change")}
      >
        {t("change.open")}
      </Button>
      <Button
        variant="destructive"
        size="lg"
        disabled={requests.isPending || requests.isError || isPendingRequest}
        onClick={() => onStart("cancel")}
      >
        {t("change.cancelOpen")}
      </Button>
    </div>
  )
}
