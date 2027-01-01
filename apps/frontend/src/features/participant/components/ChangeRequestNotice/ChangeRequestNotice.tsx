import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"

import type { MyApplicationTerm } from "@/features/participant/api/applications"
import { participantChangeRequestsQueryOptions } from "@/features/participant/api/changeRequests"
import { PendingRequestCard } from "@/features/participant/components/ChangeRequestNotice/PendingRequestCard"
import { ReviewedRequestCard } from "@/features/participant/components/ChangeRequestNotice/ReviewedRequestCard"

// Figma (Design system v2): #408 Detail · žádost odeslána · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-39109 (mobile: 22640-39243)
// Figma (Design system v2): US-114 Detail přihlášky · Žádost čeká / Změna schválená / Žádost zamítnutá · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15928-9271 (mobile: 15928-9331)
// Figma (Design system v2): #552 Detail · žádost schválena / zamítnuta / čeká · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27254-146307
// Figma (Design system v2): #652 Čekající žádost o změnu termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27281-31090 (mobile: 27281-31195)
// Figma (Design system v2): #652 Čekající žádost o odhlášení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-165507 (mobile: 27282-165612)
export function ChangeRequestNotice({
  applicationId,
  terms,
}: {
  applicationId: string
  terms: Pick<MyApplicationTerm, "termId" | "status">[]
}) {
  const { t } = useTranslation("participant")
  const query = useQuery(participantChangeRequestsQueryOptions(applicationId))
  if (query.isPending) return null
  if (query.isError) {
    return (
      <ErrorState
        title={t("request.loadError")}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  }
  const request = query.data[0]
  if (!request) return null
  if (request.status === "PENDING") {
    return (
      <PendingRequestCard
        request={request}
        terms={terms}
      />
    )
  }
  return <ReviewedRequestCard request={{ ...request, status: request.status }} />
}
