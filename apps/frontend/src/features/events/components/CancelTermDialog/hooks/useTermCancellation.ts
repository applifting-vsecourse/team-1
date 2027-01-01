import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { isNetworkError } from "ky"

import { HTTPError } from "@/lib/api-client"

import { termCancellationStatusQueryOptions, type EventTerm } from "@/features/events/api/terms"
import { useCancelTerm } from "@/features/events/hooks/useTermMutations"

/** The irreversible cancellation of a term, resting on counts read when the dialog opens. */
export function useTermCancellation({
  eventId,
  listedTerm,
  onCancelled,
}: {
  eventId: string
  listedTerm: EventTerm
  /** `cancelledApplications` is how many applications the cancellation cancelled. */
  onCancelled: (term: EventTerm, cancelledApplications: number) => void
}) {
  const [isVerifying, setIsVerifying] = useState(false)
  const cancel = useCancelTerm(eventId, listedTerm.id)

  // The counts are read again on open: they are what the irreversible action will cancel.
  const terms = useQuery(termCancellationStatusQueryOptions(eventId))
  const term = terms.data?.find(({ id }) => id === listedTerm.id) ?? listedTerm
  const affected = term.confirmedCount + term.waitlistedCount + term.toEvaluateCount
  // No answer at all (network, timeout) or a server error: the transaction may have committed
  // before the response failed, so the term may be cancelled all the same. A 4xx is definite.
  const isUnverified =
    cancel.isError && !(cancel.error instanceof HTTPError && cancel.error.response.status < 500)

  const submit = (reason: string) => {
    // The reason is optional: blank is sent as no reason.
    cancel.mutate(reason.trim() || undefined, {
      onSuccess: ({ cancelledApplications, ...cancelled }) =>
        onCancelled(cancelled, cancelledApplications),
    })
  }

  const verify = async () => {
    setIsVerifying(true)
    try {
      const { data } = await terms.refetch({ throwOnError: true })
      const current = data?.find(({ id }) => id === term.id)
      if (current?.cancelledAt) onCancelled(current, affected)
      else cancel.reset()
    } catch {
      // Still no answer: the dialog stays, the organizer can try again.
    } finally {
      setIsVerifying(false)
    }
  }

  return {
    term,
    affected,
    counts: {
      // They could not be refreshed: confirming would rest on numbers that may be stale.
      error: terms.error,
      isFresh: terms.fetchStatus === "idle" && !terms.isError,
      reload: () => void terms.refetch(),
    },
    submit,
    error: cancel.error,
    isPending: cancel.isPending,
    isUnverified,
    isConnectionError: isNetworkError(terms.error ?? cancel.error),
    verify: () => void verify(),
    isVerifying,
  }
}
