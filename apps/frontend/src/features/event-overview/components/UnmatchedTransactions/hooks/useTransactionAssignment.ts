import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { termTitle } from "@/lib/term-label"

import {
  applicationCandidatesQueryOptions,
  matchTransaction,
  type OnAssigned,
  type UnmatchedTransaction,
} from "@/features/event-overview/api/bankStatements"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { choiceOf, fallbackChoice } from "@/features/event-overview/lib/assignment"

const SEARCH_DELAY_MS = 250

/** The search of an application for a bank transaction and the choice of its term, then the match. */
export function useTransactionAssignment({
  eventId,
  transaction,
  onAssigned,
  onClose,
}: {
  eventId: string
  transaction: UnmatchedTransaction
  onAssigned?: OnAssigned
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const queryClient = useQueryClient()
  // A symbol that already points to an application starts the search with it.
  const [text, setText] = useState(
    transaction.applicationId ? (transaction.variableSymbol ?? "") : "",
  )
  const [query, setQuery] = useState(text.trim())
  const [chosen, setChosen] = useState<string | null>(null)
  const [isChoiceMissing, setIsChoiceMissing] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])

  // The result of an older query never counts while the typed text is newer (the 250 ms of the debounce).
  const isSettled = query === text.trim()
  const candidates = useQuery({
    ...applicationCandidatesQueryOptions(eventId, query, transaction),
    enabled: query !== "",
  })
  // A re-import between the list and the search: the preview is not of the amount that would be sent,
  // or there is none because the payment cannot be assigned any more (another currency).
  const isOutdated =
    candidates.data !== undefined &&
    (candidates.data.previewAmountCents !== transaction.amountCents ||
      candidates.data.candidates.some(({ terms }) => terms.some((term) => !term.afterPayment)))
  // Nor does the one kept after a failed refresh: the error hides the list, so nothing of it is sent.
  const found =
    query === "" || !isSettled || candidates.isError || isOutdated
      ? []
      : (candidates.data?.candidates ?? [])

  // The choice of the organizer, else the term the symbol points to or the only one there is.
  const selected = chosen ?? fallbackChoice(found, transaction)
  const selection = found
    .flatMap((candidate) => candidate.terms.map((term) => ({ candidate, term })))
    .find(({ candidate, term }) => choiceOf(candidate.id, term.termId) === selected)

  // The mutation carries the selection that was sent, so a change made while it runs does not matter.
  const assign = useMutation({
    mutationFn: (sent: NonNullable<typeof selection>) =>
      matchTransaction(eventId, transaction, sent.candidate.id, sent.term.termId),
    // The row and its preview are out of date: load them again, the panel stays open.
    onError: async (error) => {
      if (apiErrorCode(error) === "BANK_TRANSACTION_CHANGED") {
        await queryClient.invalidateQueries({ queryKey: overviewKeys.all() })
      }
    },
    onSuccess: async (result, sent) => {
      onAssigned?.(transaction, result.overpaidCzk)
      notify.success(
        t("bankStatement.unmatchedList.assigned"),
        `${sent.candidate.firstName} ${sent.candidate.lastName} · ${termTitle(sent.term)}`,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: overviewKeys.unmatchedTransactions(eventId) }),
        queryClient.invalidateQueries({ queryKey: overviewKeys.all() }),
      ])
      onClose()
    },
  })

  return {
    text,
    changeText: (next: string) => {
      setText(next)
      setChosen(null)
    },
    candidates,
    found,
    selected,
    choose: setChosen,
    after: selection?.term.afterPayment ?? null,
    isSettled,
    isOutdated,
    isChoiceMissing: isChoiceMissing && !selection,
    reload: () => void queryClient.invalidateQueries({ queryKey: overviewKeys.all() }),
    submit: () => {
      if (selection) assign.mutate(selection)
      else setIsChoiceMissing(true)
    },
    isPending: assign.isPending,
    error: assign.error,
  }
}
