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
  // The failed write belongs to the ride it was sent for: choosing another one hides it.
  const [dismissedError, setDismissedError] = useState<Error | null>(null)
  // Nor does it concern the people left when a refresh drops someone it was sent for.
  const [sentIds, setSentIds] = useState<ReadonlySet<string>>(new Set())
  const applicationIds = participants.map(({ applicationId }) => applicationId)
  const preview = useQuery(
    transportAssignmentPreviewQueryOptions(eventId, termId, applicationIds, transportId),
  )
  // Compared as sets: a corrected name only reorders the same people.
  const isSentSelection =
    applicationIds.length === sentIds.size && applicationIds.every((id) => sentIds.has(id))
  const isErrorOutdated = error === dismissedError || (preview.isSuccess && !isSentSelection)
  const option = options.find((item) => item.id === transportId)
  const hasChange = participants.some((participant) => participant.transportId !== transportId)

  return {
    option,
    preview,
    saveError: isErrorOutdated ? null : error,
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
