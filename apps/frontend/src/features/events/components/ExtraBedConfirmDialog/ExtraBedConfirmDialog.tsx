import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"

import type {
  AssignmentOtherTerm,
  AssignmentRoom,
  RoomMoveOption,
} from "@/features/events/api/room-assignments"
import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import {
  useExtraBedSelection,
  type ExtraBedConfirmDialogProps,
} from "@/features/events/components/ExtraBedConfirmDialog/hooks/useExtraBedSelection"

import { ExtraBedSummary } from "./ExtraBedSummary"
import { ExtraBedTerms } from "./ExtraBedTerms"

/** Who goes into the full room, and whether they are moved from another room. */
export type ExtraBedRequest = {
  applicationTermId: string
  name: string
  isMove: boolean
  isLockConfirmed?: boolean
  room: AssignmentRoom
  sourceRoom?: AssignmentRoom
  moveSourceRoomId?: string
  alsoInTerms: (AssignmentOtherTerm | RoomMoveOption)[]
  /** Terms ticked in the assignment dialog; without it every term with the room is ticked. */
  checkedTermIds?: string[]
}

// A full room takes one more person only as an extra bed, after the organizer confirms it
// (D-112): the room gets +1 bed in this term and the participant goes onto it. A participant in more
// terms is placed in the room of the same name in every ticked term, with an extra bed in the
// terms where it is full (one transaction). The bar with the buttons stays put.
export function ExtraBedConfirmDialog(props: ExtraBedConfirmDialogProps) {
  const { t } = useTranslation("events")
  const { term, request, onClose } = props
  const { room, name } = request
  const selection = useExtraBedSelection(props)
  const { save, mutation, confirmation, hasTerms, isBedAdded } = selection
  const isPending = mutation.isPending
  // With one term the text under the table is the only one, so it describes the dialog.
  const Explain = hasTerms ? "p" : DialogDescription
  if (confirmation) return confirmation
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-hidden bg-card p-4 sm:max-h-[90dvh] sm:max-w-160 sm:gap-4 sm:p-6"
        closeButtonDisabled={isPending}
      >
        <DialogTitle>
          {hasTerms
            ? t("extraBedDialog.titleTerms", { room: room.name })
            : t("extraBedDialog.title", { room: room.name })}
        </DialogTitle>
        {hasTerms ? (
          <DialogDescription className="text-base">
            {t("extraBedDialog.descriptionTerms")}
          </DialogDescription>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          <ExtraBedSummary
            name={name}
            room={room}
            term={hasTerms ? undefined : term}
          />
          {hasTerms ? (
            <ExtraBedTerms
              term={term}
              isFullHere={selection.isFullHere}
              offers={selection.offers}
              isOn={selection.isOn}
              isMoveOffered={Boolean(request.moveSourceRoomId)}
              onToggle={selection.toggleTerm}
            />
          ) : null}
          <Explain className="text-sm text-muted-foreground">
            {t(hasTerms ? "extraBedDialog.explainTerms" : "extraBedDialog.explain")}
          </Explain>
        </div>
        <div className="flex shrink-0 flex-col gap-3 border-t border-border pt-4">
          {mutation.isError ? (
            <AssignmentSaveError
              error={mutation.error}
              hasMoreTerms={hasTerms}
            />
          ) : null}
          <DialogFooter className="flex-row justify-end gap-2">
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="lg"
                disabled={isPending}
              >
                {t("roomAssignments.cancel")}
              </Button>
            </DialogClose>
            <PendingButton
              isPending={isPending}
              type="button"
              size="lg"
              className="max-sm:flex-1 sm:w-55"
              onClick={save}
            >
              {t(isBedAdded ? "extraBedDialog.confirm" : "roomAssignments.save")}
            </PendingButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
