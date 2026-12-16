import { useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  termTransportParticipantsQueryOptions,
  type TermTransport,
} from "@/features/transport/api/transport"
import { useAssignTermTransport } from "@/features/transport/hooks/useAssignTermTransport"

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

export function useTermTransportRoster(eventId: string, term: TermTransport) {
  const query = useQuery(termTransportParticipantsQueryOptions(eventId, term.termId))
  const [search, setSearch] = useState("")
  const [selection, setSelection] = useState<string[]>([])
  const [highlighted, setHighlighted] = useState<string[]>([])
  const [isAssigning, setIsAssigning] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const mutation = useAssignTermTransport(eventId, term.termId, ({ applicationIds, isBulk }) => {
    setHighlighted(isBulk ? [] : applicationIds)
    if (isBulk) {
      setSelection([])
      setIsAssigning(false)
      requestAnimationFrame(() => searchInput.current?.focus())
    }
  })

  const participants = query.data?.participants ?? []
  const isSelectable = query.data?.isEditable === true && term.transports.length > 0
  const words = normalize(search).split(/\s+/).filter(Boolean)
  const filtered = participants.filter(({ name }) =>
    words.every((word) => normalize(name).includes(word)),
  )
  const selected = isSelectable
    ? participants.filter(
        ({ applicationId, isEditable }) => isEditable && selection.includes(applicationId),
      )
    : []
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
    isPending: mutation.isPending,
    error: mutation.error,
    updateSelection,
    openAssignment: () => {
      mutation.reset()
      setIsAssigning(true)
    },
    closeAssignment: () => setIsAssigning(false),
    assignOne: (applicationId: string, transportId: string) => {
      const option = term.transports.find(({ id }) => id === transportId)
      mutation.mutate({
        applicationIds: [applicationId],
        transportId,
        exceededBy: option?.exceededByNextChoice,
      })
    },
    assignSelected: (transportId: string) =>
      mutation.mutate({
        applicationIds: selected.map(({ applicationId }) => applicationId),
        transportId,
        isBulk: true,
      }),
  }
}
