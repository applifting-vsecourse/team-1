import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  transportAssignmentPreviewQueryOptions,
  type TermTransportParticipant,
  type TransportSummary,
} from "@/features/transport/api/transport"

/** The ride chosen for the selected people, its preview and whether a failed write still applies. */
export function useAssignTransportChoice({
  eventId,
  termId,
  participants,
  options,
  error,
  onAssign,
}: {
  eventId: string
  termId: string
  participants: TermTransportParticipant[]
  options: TransportSummary[]
  error: Error | null
  onAssign: (transportId: string) => void
}) {
  const [transportId, setTransportId] = useState("")
  // A failed write belongs to the ride and the people it was sent for. Once hidden it stays hidden.
  const [dismissedError, setDismissedError] = useState<Error | null>(null)
  const [sentIds, setSentIds] = useState<ReadonlySet<string>>(new Set())
  const applicationIds = participants.map(({ applicationId }) => applicationId)
  const preview = useQuery(
    transportAssignmentPreviewQueryOptions(eventId, termId, applicationIds, transportId),
  )
  // Compared as sets: a corrected name only reorders the same people.
  const isSentSelection =
    applicationIds.length === sentIds.size && applicationIds.every((id) => sentIds.has(id))
  if (error !== dismissedError && preview.isSuccess && !isSentSelection) setDismissedError(error)
  const option = options.find((item) => item.id === transportId)
  const hasChange = participants.some((participant) => participant.transportId !== transportId)
  const firstTransportId = participants[0]?.transportId
  const unchangedTransportId =
    firstTransportId &&
    participants.every((participant) => participant.transportId === firstTransportId)
      ? firstTransportId
      : undefined

  return {
    option,
    preview,
    saveError: error === dismissedError ? null : error,
    unchangedTransportId,
    canAssign:
      option !== undefined &&
      preview.data !== undefined &&
      !preview.isError &&
      !preview.isFetching &&
      hasChange,
    choose: (id: string) => {
      setTransportId(id)
      setDismissedError(error)
    },
    assign: () => {
      setSentIds(new Set(applicationIds))
      onAssign(transportId)
    },
  }
}
