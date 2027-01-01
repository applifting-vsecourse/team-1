import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Card } from "@/components/ui/card"
import { isForbidden } from "@/lib/api-client"

import { eventQueryOptions } from "@/features/events/api/events"
import { termsQueryOptions, type EventTerm } from "@/features/events/api/terms"
import {
  EventTermDialogs,
  type EventTermDialog,
} from "@/features/events/components/EventTermDialogs"
import { EventTermNotice } from "@/features/events/components/EventTermNotice"
import { MobileTermList } from "@/features/events/components/MobileTermList"
import { MobileTermSelection } from "@/features/events/components/MobileTermSelection"
import { TermListActions } from "@/features/events/components/TermListActions"
import { TermTable } from "@/features/events/components/TermTable/TermTable"
import { useDropDeniedData } from "@/features/events/hooks/useDropDeniedData"
import { useIsMobileTermList } from "@/features/events/hooks/useIsMobileTermList"
import { useTermActionResults } from "@/features/events/hooks/useTermActionResults"
import { useTermSelection } from "@/features/events/hooks/useTermSelection"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

// Figma v2: #735 Duplikace · menu ⋯ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-5539 (mobile 27828-5860).
// Figma v2: #735 Hromadná cena · výběr · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-7211 (mobile 27828-7577).
// Figma v2: #735 Hromadná cena · uloženo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-8669 (mobile 27828-8991).
export function EventTerms({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const isMobile = useIsMobileTermList()
  const event = useQuery(eventQueryOptions(eventId))
  const terms = useQuery(termsQueryOptions(eventId))
  const [dialog, setDialog] = useState<EventTermDialog | null>(null)
  const selection = useTermSelection(terms.data ?? [])
  const { isEditing, isSelecting, selected, finishEditing } = selection
  const {
    notice,
    changedIds,
    clearHighlight,
    recordTermSaved,
    recordBatchSaved,
    recordCancellation,
  } = useTermActionResults()

  useDropDeniedData(eventQueryOptions(eventId).queryKey, event.error)
  useDropDeniedData(termsQueryOptions(eventId).queryKey, terms.error)
  const denied = [event.error, terms.error].find(isForbidden)
  // Nor does the dialog open again by itself once the access is back.
  if (denied && dialog) setDialog(null)
  const error = denied ?? event.error ?? terms.error
  // A failed reload keeps an open dialog, so what was typed into it is not lost. Without one,
  // nothing more may be written from the stale list.
  if (error && (denied || !dialog || !event.data || !terms.data)) {
    return (
      <ErrorState
        title={t("terms.errorTitle")}
        error={error}
        onRetry={() => {
          void event.refetch()
          void terms.refetch()
        }}
      />
    )
  }
  if (!event.data || !terms.data) return <LoadingState />

  const selectTerm = (termId: string, checked: boolean | "indeterminate") => {
    clearHighlight()
    selection.selectTerm(termId, checked)
  }
  const openTermAction = (kind: "edit" | "duplicate" | "cancel", term: EventTerm) =>
    setDialog({ kind, term })
  const close = () => setDialog(null)
  const highlightedIds = isSelecting ? [] : changedIds
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        isTitleHidden
        title={t("terms.title")}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {isMobile && isEditing ? (
          <MobileTermSelection
            total={terms.data.length}
            selectedCount={selected.length}
            selectionState={selection.selectionState}
            canSelect={selection.canSelect}
            onSelectAll={selection.selectAll}
          />
        ) : isEditing ? (
          <p
            role="status"
            className="text-sm text-muted-foreground"
          >
            {t("terms.batch.selected", { count: selected.length })}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("terms.batch.total", { count: terms.data.length })}
          </p>
        )}
        <TermListActions
          isEditing={isEditing}
          hasSelection={isSelecting}
          canEdit={selection.canSelect}
          onStartEditing={selection.startEditing}
          onFinishEditing={finishEditing}
          onChangePrice={() => setDialog({ kind: "price", termIds: selected })}
          onAdd={() => setDialog({ kind: "add" })}
          onAddSeries={() => setDialog({ kind: "series" })}
        />
      </div>
      <EventTermNotice
        eventId={eventId}
        notice={notice}
        isPaymentsAvailable={event.data.modules.payments && !isEventSetupIncomplete(event.data)}
      />
      <Card className="block overflow-hidden p-0">
        {terms.data.length === 0 ? (
          <div className="p-6">
            <EmptyState message={t("terms.empty")} />
          </div>
        ) : isMobile ? (
          <MobileTermList
            terms={terms.data}
            selectedIds={selected}
            highlightedIds={highlightedIds}
            onSelectTerm={isEditing ? selectTerm : undefined}
            onTermAction={openTermAction}
          />
        ) : (
          <TermTable
            terms={terms.data}
            selection={selection}
            highlightedIds={highlightedIds}
            onSelectTerm={selectTerm}
            onTermAction={openTermAction}
          />
        )}
      </Card>

      <EventTermDialogs
        dialog={dialog}
        eventId={eventId}
        isPaymentDateFixed={event.data.isPaymentDateFixed}
        onClose={close}
        onFinishEditing={finishEditing}
        onCancelTerm={(term) => setDialog({ kind: "cancel", term })}
        onTermSaved={recordTermSaved}
        onBatchSaved={recordBatchSaved}
        onCancelled={recordCancellation}
      />
    </div>
  )
}
