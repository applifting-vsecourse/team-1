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
  const selectionKey = JSON.stringify([
    applicationId,
    amountCzk,
    termId,
    ...candidates.map(({ id }) => id),
  ])
  const [choice, setChoice] = useState<{ key: string; id: string | null }>()
  const hasCurrentChoice = choice?.key === selectionKey
  if (choice && !hasCurrentChoice) setChoice(undefined)
  const defaultId = candidates.length === 1 ? candidates[0]!.id : null
  const selectedId = hasCurrentChoice ? choice.id : defaultId

  return {
    candidates,
    selected: candidates.find(({ id }) => id === selectedId),
    select: (id: string | null) => setChoice({ key: selectionKey, id }),
    isChecking: query.isFetching,
    isError: query.isError,
    refresh: query.refetch,
  }
}
