import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { applicationKeys, participantKeys } from "@/lib/queryKeys"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  changeTermStatus,
  type TermStatus,
  type TermStatusDetail,
} from "@/features/event-overview/api/termStatus"
import { offeredStatuses } from "@/features/event-overview/components/TermStatusChange/lib/offered-statuses"

/** The chosen status, the consent to exceed the capacity and the change itself. */
export function useTermStatusChange({
  applicationId,
  term,
  onClose,
}: {
  applicationId: string
  term: TermStatusDetail
  onClose: () => void
}) {
  const client = useQueryClient()
  const allowed = offeredStatuses(term)
  const [to, setTo] = useState<TermStatus>(allowed[0] ?? "CONFIRMED")
  const isFull = term.confirmationExceedsCapacity
  const [isOverCapacity, setIsOverCapacity] = useState(allowed[0] === "CONFIRMED" && isFull)
  const [isOverCapacityConfirmed, setIsOverCapacityConfirmed] = useState(false)
  const mutation = useMutation({
    mutationFn: () =>
      changeTermStatus(applicationId, term.termId, to, isOverCapacity && isOverCapacityConfirmed),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
        client.invalidateQueries({
          queryKey: applicationKeys.transport(applicationId, "organizer"),
        }),
      ])
      onClose()
    },
    onError: (error) => {
      if ((error as { code?: string }).code === "CAPACITY_EXCEEDED") {
        setIsOverCapacity(true)
        setIsOverCapacityConfirmed(false)
      }
    },
  })
  const hasError =
    mutation.error && (mutation.error as { code?: string }).code !== "CAPACITY_EXCEEDED"
  return {
    allowed,
    to,
    select: (status: TermStatus) => {
      setTo(status)
      setIsOverCapacity(status === "CONFIRMED" && isFull)
      setIsOverCapacityConfirmed(false)
      mutation.reset()
    },
    isOverCapacity,
    isOverCapacityConfirmed,
    setIsOverCapacityConfirmed,
    submit: () => mutation.mutate(),
    isPending: mutation.isPending,
    hasError: Boolean(hasError),
  }
}
