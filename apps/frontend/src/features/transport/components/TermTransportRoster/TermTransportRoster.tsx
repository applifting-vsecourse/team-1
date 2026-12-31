import { useRef, type ReactNode } from "react"
import { Search, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions } from "@/components/molecules/SectionActions"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { type TermTransport } from "@/features/transport/api/transport"
import { useTermTransportRoster } from "@/features/transport/components/TermTransportRoster/hooks/useTermTransportRoster"

import { AssignTransportDialog } from "./AssignTransportDialog"
import { TermTransportRosterTable } from "./TermTransportRosterTable"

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
  const roster = useTermTransportRoster(eventId, term)
  const {
    query,
    participants,
    filtered,
    selected,
    highlighted,
    searchInput,
    search,
    isSelectable,
    isAssigning,
    isPending,
  } = roster
  const bulkTrigger = useRef<HTMLButtonElement>(null)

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
            onChange={(event) => roster.setSearch(event.target.value)}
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
              <SectionActions
                primary={
                  <Button
                    ref={bulkTrigger}
                    size="lg"
                    disabled={isPending}
                    onClick={roster.openAssignment}
                  >
                    {t("termRoster.assign")}
                  </Button>
                }
              />
            </div>
          ) : null}
          <TermTransportRosterTable
            key={term.termId}
            eventId={eventId}
            options={term.transports}
            participants={participants}
            filtered={filtered}
            selected={selected.map(({ applicationId }) => applicationId)}
            highlighted={highlighted}
            search={search}
            isSelectable={isSelectable}
            isPending={isPending}
            onSelect={roster.updateSelection}
            onChange={roster.assignOne}
          />
          {isAssigning ? (
            <AssignTransportDialog
              eventId={eventId}
              termId={term.termId}
              participants={selected}
              options={term.transports}
              isPending={isPending}
              error={roster.error}
              onAssign={roster.assignSelected}
              onReload={() => void roster.reload()}
              onClose={() => {
                roster.closeAssignment()
                // The button is gone once nobody stays selected.
                requestAnimationFrame(() => (bulkTrigger.current ?? searchInput.current)?.focus())
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
