import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"
import { applicationKeys, organizerKeys, participantKeys } from "@/lib/queryKeys"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  decideApplication,
  termStatusesQueryOptions,
} from "@/features/event-overview/api/termStatus"
import {
  canDecide,
  type ApplicationDecisionDialogProps,
  type DecisionTerm,
} from "@/features/event-overview/lib/application-decision"

export function useApplicationDecision(
  { application, eventId, status, onClose }: Omit<ApplicationDecisionDialogProps, "hasPayments">,
  initialTerms: DecisionTerm[],
) {
  const client = useQueryClient()
  const [terms, setTerms] = useState(initialTerms)
  const [isChoice] = useState(initialTerms.length > 1)
  const [selected, setSelected] = useState(
    () =>
      new Set(
        terms
          .filter((term) => terms.length === 1 || term.status === "TO_EVALUATE")
          .map((term) => term.termId),
      ),
  )
  const [approved, setApproved] = useState<ReadonlySet<string>>(new Set())
  const chosen = terms.filter((term) => selected.has(term.termId))
  const isConfirm = status === "CONFIRMED"
  const needsConsent = (term: DecisionTerm) => isConfirm && term.confirmationExceedsCapacity
  const hasCapacityConsent = chosen.every(
    (term) => !needsConsent(term) || approved.has(term.termId),
  )
  const mutation = useMutation({
    mutationFn: () =>
      decideApplication(
        application.id,
        status,
        chosen.map((term) => ({
          termId: term.termId,
          expectedFrom: term.status,
          ...(needsConsent(term) && { confirmOverCapacity: approved.has(term.termId) }),
        })),
      ),
    onSuccess: async () => {
      onClose()
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: overviewKeys.occupancy(eventId) }),
        client.invalidateQueries({ queryKey: organizerKeys.application(application.id) }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
        client.invalidateQueries({ queryKey: applicationKeys.detail(application.id) }),
      ])
    },
    onError: async (error) => {
      const code = apiErrorCode(error)
      if (code !== "CAPACITY_EXCEEDED" && code !== "INVALID_STATUS_TRANSITION") return
      // Recheck the original terms before letting the organizer retry.
      try {
        const latest = await client.fetchQuery({
          ...termStatusesQueryOptions(application.id),
          staleTime: 0,
        })
        const next = latest.filter(
          (term): term is DecisionTerm =>
            canDecide(term, status) &&
            terms.some((old) => old.termId === term.termId && old.status === term.status),
        )
        if (chosen.some((term) => !next.some((entry) => entry.termId === term.termId))) {
          setSelected(new Set())
        }
        setTerms(next)
      } catch {
        // Keep the original write error visible if the refreshed capacity could not be loaded.
      }
      setApproved(new Set())
      await client.invalidateQueries({ queryKey: overviewKeys.applicationLists(eventId) })
    },
  })
  const toggleTerm = (termId: string, isChecked: boolean) => {
    const next = new Set(selected)
    if (isChecked) next.add(termId)
    else next.delete(termId)
    setSelected(next)
    if (!isChecked) {
      const remaining = new Set(approved)
      remaining.delete(termId)
      setApproved(remaining)
    }
  }

  const toggleConsent = (termId: string, isChecked: boolean) => {
    const next = new Set(approved)
    if (isChecked) next.add(termId)
    else next.delete(termId)
    setApproved(next)
  }

  return {
    terms,
    isChoice,
    selected,
    approved,
    isConfirm,
    needsConsent,
    canSubmit: chosen.length > 0 && hasCapacityConsent,
    mutation,
    toggleTerm,
    toggleConsent,
  }
}
