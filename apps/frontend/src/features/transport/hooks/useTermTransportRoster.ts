import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  termTransportParticipantsQueryOptions,
  transportKeys,
  type TermTransport,
} from "@/features/transport/api/transport"
import { useAssignTermTransport } from "@/features/transport/hooks/useAssignTermTransport"
import { normalizeSearch } from "@/features/transport/lib/normalizeSearch"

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
  if (shownTermId !== term.termId) {
    setShownTermId(term.termId)
    setSearch("")
    setSelection([])
    setHighlighted([])
    setIsAssigning(false)
  }
  const mutation = useAssignTermTransport(eventId, ({ termId, applicationIds, isBulk }) => {
    // The term may have been switched before the answer came: the new table is not this write's.
    if (termId !== term.termId) return
    setHighlighted(applicationIds)
    if (isBulk) {
      setSelection([])
      setIsAssigning(false)
      requestAnimationFrame(() => searchInput.current?.focus())
    }
  })

  // One mutation observer serves every term, so its state is only ours while it is ours.
  const isOwnWrite = mutation.variables?.termId === term.termId
  const participants = query.data?.participants ?? []
  const isSelectable = query.data?.isEditable === true && term.transports.length > 0
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean)
  const filtered = participants.filter(({ name }) =>
    words.every((word) => normalizeSearch(name).includes(word)),
  )
  const selected = isSelectable
    ? participants.filter(
        ({ applicationId, isEditable }) => isEditable && selection.includes(applicationId),
      )
    : []
  // A refresh dropped everyone from under the open dialog. Not on a term switch (reset above)
  // and not after an assignment (it closes the dialog itself).
  if (shownTermId === term.termId && isAssigning && selected.length === 0) {
    setIsAssigning(false)
    setLostCount((count) => count + 1)
  }
  useEffect(() => {
    if (lostCount === 0) return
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
    isPending: mutation.isPending && isOwnWrite,
    error: isOwnWrite ? mutation.error : null,
    updateSelection,
    openAssignment: () => {
      mutation.reset()
      setIsAssigning(true)
    },
    closeAssignment: () => setIsAssigning(false),
    /** The selection or the rides changed under the dialog: read them again. */
    reload: () => {
      mutation.reset()
      return client.invalidateQueries({ queryKey: transportKeys.event(eventId) })
    },
    assignOne: (applicationId: string, transportId: string) => {
      const option = term.transports.find(({ id }) => id === transportId)
      mutation.mutate({
        termId: term.termId,
        applicationIds: [applicationId],
        transportId,
        exceededBy: option?.exceededByNextChoice,
      })
    },
    assignSelected: (transportId: string) =>
      mutation.mutate({
        termId: term.termId,
        applicationIds: selected.map(({ applicationId }) => applicationId),
        transportId,
        isBulk: true,
      }),
  }
}
