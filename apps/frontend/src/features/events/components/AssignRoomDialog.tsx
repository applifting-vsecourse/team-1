import { useState } from "react"
import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { type AssignmentRoom } from "@/features/events/api/room-assignments"
import { AssignmentDialogFooter } from "@/features/events/components/AssignmentDialogFooter"
import { AssignmentOtherTerms } from "@/features/events/components/AssignmentOtherTerms"
import { AssignmentRoomChoices } from "@/features/events/components/AssignmentRoomChoices"
import { type ExtraBedRequest } from "@/features/events/components/ExtraBedConfirmDialog"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"
import { termLine } from "@/features/events/components/room-assignment-terms"
import { useAssignRoomDialog, type AssignTarget } from "@/features/events/hooks/useAssignRoomDialog"
import { type RoomSelectionResult } from "@/features/events/hooks/useSaveRoomSelection"

// Figma: Přesunout účastníka · další termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242684 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242958
// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28425-59898 (60317 mobile, 60661 / 61078 step two)
export function AssignRoomDialog({
  eventId,
  term,
  rooms,
  target,
  onClose,
  onDone,
  onNeedsExtraBed,
}: {
  eventId: string
  term: { termId: string; startsOn: string; endsOn: string }
  rooms: AssignmentRoom[]
  target: AssignTarget
  onClose: () => void
  onDone: (result: RoomSelectionResult) => void
  onNeedsExtraBed: (request: ExtraBedRequest) => void
}) {
  const { t } = useTranslation("events")
  const { genderLabel, statusLabel, roomTitle } = useAssignmentLabels()
  const { isMove, selected, current, options, mutation, confirmation, ...selection } =
    useAssignRoomDialog({
      eventId,
      termId: term.termId,
      rooms,
      target,
      onDone: (result) => {
        onDone(result)
        onClose()
      },
    })
  const isPending = mutation.isPending
  const isLoadingOptions = isMove && !options.data
  const [isChoosingTerms, setChoosingTerms] = useState(false)
  const hasSteps = isMove && selection.alsoInTerms.length > 0
  const isRoomStep = hasSteps && !isChoosingTerms
  const submit = () => {
    if (isPending || !selected || isLoadingOptions) return
    if (isRoomStep) {
      setChoosingTerms(true)
      return
    }
    if (selection.isSelectedFull || selection.isExtraBedNeeded) {
      onNeedsExtraBed({
        applicationTermId: target.applicationTermId,
        name: target.name,
        isMove,
        room: selected,
        sourceRoom: current,
        moveSourceRoomId: target.currentRoomId ?? undefined,
        alsoInTerms: selection.alsoInTerms,
        checkedTermIds:
          selection.isSelectedFull && !isMove
            ? undefined
            : selection.checked.map(({ other }) => other.termId),
        isLockConfirmed: target.isLockConfirmed,
      })
      onClose()
      return
    }
    selection.save()
  }
  if (confirmation) return confirmation
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        closeButtonDisabled={isPending}
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-hidden bg-card p-4 sm:max-h-[90dvh] sm:max-w-160 sm:gap-4 sm:p-6",
          isMove &&
            "gap-4 sm:max-h-[calc(100dvh-2rem)] sm:gap-5 max-sm:[&>[data-slot=dialog-title]]:pr-16",
        )}
      >
        <DialogTitle className={cn("pr-10", isMove && "min-h-control shrink-0 content-center")}>
          {t(isMove ? "roomAssignments.moveTitle" : "roomAssignments.assignTitle")}
        </DialogTitle>
        {hasSteps && (
          <DialogStep
            step={isRoomStep ? 1 : 2}
            total={2}
            title={t(isRoomStep ? "roomGroup.roomStep" : "roomGroup.otherStep")}
          />
        )}
        <DialogDescription className={cn("text-base", isMove && "text-muted-foreground")}>
          {isChoosingTerms
            ? t("roomGroup.otherInstructions")
            : t(isMove ? "roomAssignments.moveDescription" : "roomAssignments.assignDescription", {
                term: isMove
                  ? termLine(term).replaceAll(" ", "\u00a0").replace("–", "–\u2060")
                  : termLine(term),
              })}
        </DialogDescription>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div
            className={cn(
              "flex shrink-0 flex-col gap-0.5 rounded-lg border border-border px-3 py-2.5",
              isMove && "rounded-md",
            )}
          >
            <span className="text-sm font-medium break-words">{target.name}</span>
            <span className="text-sm text-muted-foreground">
              {isChoosingTerms ? (
                termLine(term) + " · " + current?.name + " → " + selected?.name
              ) : (
                <>
                  {genderLabel(target.gender)} · {statusLabel(target.status)}
                  {current ? ` · ${t("roomAssignments.nowIn", { room: roomTitle(current) })}` : ""}
                </>
              )}
            </span>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain">
            {!isChoosingTerms && (
              <AssignmentRoomChoices
                rooms={rooms}
                gender={target.gender}
                currentRoomId={target.currentRoomId}
                selectedRoomId={selected?.id ?? ""}
                isMove={isMove}
                onSelect={selection.selectRoom}
              />
            )}
            {!isRoomStep && (
              <AssignmentOtherTerms
                roomName={selected?.name ?? ""}
                offers={selection.offers}
                checked={selection.checked}
                isMove={isMove}
                onChange={selection.toggleTerm}
              />
            )}
            {isMove && options.isError && !options.data ? (
              <ErrorState
                title={t("roomAssignments.loadFailed")}
                error={options.error}
                onRetry={() => {
                  void options.refetch()
                }}
              />
            ) : null}
          </div>
          <AssignmentDialogFooter
            selected={selected}
            checked={isRoomStep ? [] : selection.checked}
            onBack={isChoosingTerms ? () => setChoosingTerms(false) : undefined}
            isRoomStep={isRoomStep}
            isMove={isMove}
            isExtraBedNeeded={selection.isExtraBedNeeded}
            isPending={isPending}
            isLoadingOptions={isLoadingOptions}
            error={mutation.error}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}
