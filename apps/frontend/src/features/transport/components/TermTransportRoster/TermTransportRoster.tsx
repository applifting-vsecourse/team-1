import { useRef, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Search, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  termTransportParticipantsQueryOptions,
  type TermTransport,
} from "@/features/transport/api/transport"
import { useAssignTermTransport } from "@/features/transport/hooks/useAssignTermTransport"

import { AssignTransportDialog } from "./AssignTransportDialog"
import { TermTransportRosterTable } from "./TermTransportRosterTable"

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

// Figma: Doprava · Účastníci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-33342 (360 px: 28352-62485)
export function TermTransportRoster({
  eventId,
  term,
  termSelect,
}: {
  eventId: string
  term: TermTransport
  termSelect: ReactNode
}) {
  const { t } = useTranslation("transport")
  const query = useQuery(termTransportParticipantsQueryOptions(eventId, term.termId))
  const [search, setSearch] = useState("")
  const [selection, setSelection] = useState<string[]>([])
  const [highlighted, setHighlighted] = useState<string[]>([])
  const [isAssigning, setIsAssigning] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const bulkTrigger = useRef<HTMLButtonElement>(null)
  const mutation = useAssignTermTransport(eventId, term.termId, ({ applicationIds, isBulk }) => {
    setHighlighted(applicationIds)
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
  const selectedIds = selected.map(({ applicationId }) => applicationId)
  const updateSelection = (ids: string[], isChecked: boolean) => {
    setSelection((current) =>
      isChecked ? [...new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)),
    )
  }

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="flex flex-col gap-2 sm:flex-row">
        {termSelect}
        <div className="relative sm:w-70">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={searchInput}
            type="search"
            aria-label={t("searchParticipant")}
            placeholder={t("searchParticipant")}
            className="pl-control"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>
      {query.isError ? (
        <ErrorState
          title={t("loadFailed")}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.isPending ? <LoadingState /> : null}
      {query.data ? (
        <>
          {query.data.isEditable ? null : (
            <Alert>
              <TriangleAlert aria-hidden />
              <p>{t("closed")}</p>
            </Alert>
          )}
          {isSelectable && selected.length > 0 ? (
            <div className="sticky bottom-0 z-20 order-last -mx-4 flex flex-col gap-2 border-t border-border-strong bg-card px-4 py-3 lg:static lg:order-none lg:mx-0 lg:flex-row lg:items-center lg:justify-between lg:rounded-lg lg:border lg:border-border">
              <p
                role="status"
                aria-atomic="true"
                className="text-sm text-muted-foreground"
              >
                {t("termRoster.selectedCount", { count: selected.length })}
              </p>
              <Button
                ref={bulkTrigger}
                size="lg"
                disabled={mutation.isPending}
                onClick={() => {
                  mutation.reset()
                  setIsAssigning(true)
                }}
              >
                {t("termRoster.assign")}
              </Button>
            </div>
          ) : null}
          <TermTransportRosterTable
            eventId={eventId}
            options={term.transports}
            participants={participants}
            filtered={filtered}
            selected={selectedIds}
            highlighted={highlighted}
            search={search}
            isSelectable={isSelectable}
            isPending={mutation.isPending}
            onSelect={updateSelection}
            onChange={(applicationId, transportId) => {
              const option = term.transports.find(({ id }) => id === transportId)
              mutation.mutate({
                applicationIds: [applicationId],
                transportId,
                exceededBy: option?.exceededByNextChoice,
              })
            }}
          />
          {isAssigning && isSelectable && selected.length > 0 ? (
            <AssignTransportDialog
              participants={selected}
              options={term.transports}
              isPending={mutation.isPending}
              error={mutation.error}
              onAssign={(transportId) =>
                mutation.mutate({ applicationIds: selectedIds, transportId, isBulk: true })
              }
              onClose={() => {
                setIsAssigning(false)
                requestAnimationFrame(() => bulkTrigger.current?.focus())
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
