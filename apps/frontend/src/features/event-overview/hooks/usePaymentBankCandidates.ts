import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  paymentBankCandidatesQueryOptions,
  type PaymentBankCandidate,
} from "@/features/event-overview/api/payments"

const NO_CANDIDATES: PaymentBankCandidate[] = []

export function usePaymentBankCandidates(
  applicationId: string,
  amountCzk?: number,
  termId?: string,
) {
  const query = useQuery(paymentBankCandidatesQueryOptions(applicationId, amountCzk, termId))
  const candidates = query.isError ? NO_CANDIDATES : (query.data?.transactions ?? NO_CANDIDATES)
  const [choice, setChoice] = useState<{
    applicationId: string
    selectedId: string | null
    declinedIds: string[]
  }>()
  const currentChoice = choice?.applicationId === applicationId ? choice : undefined
  const explicitMatch = candidates.find(({ id }) => id === currentChoice?.selectedId)
  const singleMatch = candidates.length === 1 ? candidates[0] : undefined
  const defaultMatch =
    singleMatch && !currentChoice?.declinedIds.includes(singleMatch.id) ? singleMatch : undefined

  return {
    candidates,
    selected: explicitMatch ?? defaultMatch,
    select: (id: string | null) => {
      setChoice((previous) => {
        const declinedIds = previous?.applicationId === applicationId ? previous.declinedIds : []
        // A refusal applies only to transactions already offered in the dialog.
        return {
          applicationId,
          selectedId: id,
          declinedIds:
            id === null
              ? [...new Set([...declinedIds, ...candidates.map((candidate) => candidate.id)])]
              : declinedIds.filter((declinedId) => declinedId !== id),
        }
      })
    },
    isChecking: query.isFetching,
    isError: query.isError,
    refresh: query.refetch,
  }
}
