import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventKeys } from "@/lib/queryKeys"

import {
  cancelTerm,
  createTerm,
  createTermSeries,
  duplicateTerm,
  updateTerm,
  updateTermPrices,
  type LaunchChoice,
  type TermInput,
} from "@/features/events/api/terms"

/** Terms change the event too (term count, dates, readiness of the link), so both refetch. */
function useRefreshEvent(eventId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
      queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
    ])
}

export function useCreateTerm(eventId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: (input: TermInput) => createTerm(eventId, input),
    onSuccess: refresh,
  })
}

export function useUpdateTerm(eventId: string, termId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: (input: TermInput) => updateTerm(eventId, termId, input),
    onSuccess: refresh,
  })
}

export function useCancelTerm(eventId: string, termId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: (reason?: string) => cancelTerm(eventId, termId, reason),
    onSuccess: refresh,
  })
}

type BatchTermInput =
  | ({ kind: "series"; terms: TermInput[] } & Partial<LaunchChoice>)
  | { kind: "duplicate"; termId: string; input: TermInput & { includeExtraBeds: boolean } }
  | { kind: "price"; termIds: string[]; priceCzk: number }

export function useBatchTermMutation(eventId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: async (request: BatchTermInput) => {
      switch (request.kind) {
        case "series": {
          const { kind: _, terms, ...launch } = request
          await createTermSeries(eventId, terms, launch)
          return []
        }
        case "duplicate": {
          const term = await duplicateTerm(eventId, request.termId, request.input)
          return [term.id]
        }
        case "price":
          await updateTermPrices(eventId, request.termIds, request.priceCzk)
          return request.termIds
      }
    },
    onSuccess: refresh,
  })
}
