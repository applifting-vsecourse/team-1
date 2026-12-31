import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useMutationState, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  assignTransportKey,
  termTransportParticipantsQueryOptions,
  transportKeys,
  type TermTransport,
} from "@/features/transport/api/transport"
import { useAssignTermTransport } from "@/features/transport/components/TermTransportRoster/hooks/useAssignTermTransport"
import { normalizeSearch } from "@/features/transport/components/TermTransportRoster/lib/normalizeSearch"

export function useTermTransportRoster(eventId: string, term: TermTransport) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  const query = useQuery(termTransportParticipantsQueryOptions(eventId, term.termId))
  const [search, setSearch] = useState("")
  const [selection, setSelection] = useState<string[]>([])
  const [highlighted, setHighlighted] = useState<string[]>([])
  const [isAssigning, setIsAssigning] = useState(false)
  const [lostCount, setLostCount] = useState(0)
  const searchInput = useRef<HTMLInputElement>(null)
  // Reset in place: remounting on a new term would take the focus off the term select.
  const [shownTermId, setShownTermId] = useState(term.termId)
  // Failed bulk writes by term: a slow answer may arrive after another term was opened.
  const [failures, setFailures] = useState<Record<string, Error>>({})
  if (shownTermId !== term.termId) {
    setShownTermId(term.termId)
    setSearch("")
    setSelection([])
    setHighlighted([])
    setIsAssigning(false)
  }
  // A ref: once a second write starts, the first one keeps the callback from the render before it.
  const openTermId = useRef(term.termId)
  useLayoutEffect(() => {
    openTermId.current = term.termId
  }, [term.termId])
  const mutation = useAssignTermTransport(
    eventId,
    ({ termId, applicationIds, isBulk }) => {
      // The term may have been switched before the answer came: the new table is not this write's.
      if (termId !== openTermId.current) return
      setHighlighted(isBulk ? [] : applicationIds)
      if (isBulk) {
        setSelection([])
        setIsAssigning(false)
        requestAnimationFrame(() => searchInput.current?.focus())
      }
    },
    (termId, error) => setFailures((current) => ({ ...current, [termId]: error })),
  )
  const clearFailure = () => setFailures(({ [term.termId]: _, ...rest }) => rest)

  // Every write in flight, not just the last one: the observer only follows the latest mutate.
  const isPending = useMutationState({
    filters: { mutationKey: assignTransportKey(eventId), status: "pending" },
    select: (mutation) => (mutation.state.variables as { termId: string }).termId,
  }).includes(term.termId)

  const participants = query.data?.participants ?? []
  const isSelectable = query.data?.isEditable === true && term.transports.length > 0
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean)
  const filtered = participants.filter(({ name }) =>
    words.every((word) => normalizeSearch(name).includes(word)),
  )
  const assignableIds = new Set(
    isSelectable
      ? participants.filter(({ isEditable }) => isEditable).map((item) => item.applicationId)
      : [],
  )
  // Forget whoever a refresh made unassignable, or they would be ticked again once they return.
  if (query.data && selection.some((id) => !assignableIds.has(id))) {
    setSelection((current) => current.filter((id) => assignableIds.has(id)))
  }
  const selected = participants.filter(
    ({ applicationId }) => assignableIds.has(applicationId) && selection.includes(applicationId),
  )
  // A refresh dropped everyone from under the open dialog. Not on a term switch (reset above)
  // and not after an assignment (it closes the dialog itself).
  if (shownTermId === term.termId && isAssigning && selected.length === 0) {
    setIsAssigning(false)
    setLostCount((count) => count + 1)
  }
  // Once per loss: a language switch changes `t` and would repeat the notice and take the focus.
  const noticedCount = useRef(0)
  useEffect(() => {
    if (lostCount === noticedCount.current) return
    noticedCount.current = lostCount
    notify.info(t("termRoster.selectionLost"))
    requestAnimationFrame(() => searchInput.current?.focus())
  }, [lostCount, t])
  const updateSelection = (ids: string[], isChecked: boolean) => {
    setSelection((current) =>
      isChecked ? [...new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)),
    )
  }

  return {
    query,
    participants,
    filtered,
    selected,
    highlighted,
    searchInput,
    search,
    setSearch,
    isSelectable,
    isAssigning,
    isPending,
    error: failures[term.termId] ?? null,
    updateSelection,
    openAssignment: () => {
      clearFailure()
      setIsAssigning(true)
    },
    closeAssignment: () => setIsAssigning(false),
    /** The selection or the rides changed under the dialog: read them again. */
    reload: () => client.invalidateQueries({ queryKey: transportKeys.event(eventId) }),
    assignOne: (applicationId: string, transportId: string) => {
      const option = term.transports.find(({ id }) => id === transportId)
      mutation.mutate({
        termId: term.termId,
        applicationIds: [applicationId],
        transportId,
        exceededBy: option?.exceededByNextChoice,
      })
    },
    assignSelected: (transportId: string) => {
      clearFailure()
      mutation.mutate({
        termId: term.termId,
        applicationIds: selected.map(({ applicationId }) => applicationId),
        transportId,
        isBulk: true,
      })
    },
  }
}
