import { useState } from "react"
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
import { cn } from "@/lib/utils"

import {
  type AssignmentOtherTerm,
  type AssignmentRoom,
  type RoomMoveOption,
} from "@/features/events/api/room-assignments"
import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import { ExtraBedTermRow } from "@/features/events/components/ExtraBedTermRow"
import {
  freeBedCount,
  useAssignmentLabels,
} from "@/features/events/components/room-assignment-labels"
import { otherTermOffers, termLine } from "@/features/events/components/room-assignment-terms"
import {
  useSaveRoomSelection,
  type RoomSelectionResult,
} from "@/features/events/hooks/useSaveRoomSelection"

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
export function ExtraBedConfirmDialog({
  eventId,
  term,
  request,
  onClose,
  onDone,
}: {
  eventId: string
  term: { termId: string; startsOn: string; endsOn: string }
  request: ExtraBedRequest
  onClose: () => void
  onDone: (result: RoomSelectionResult) => void
}) {
  const { t } = useTranslation("events")
  const { roomTitle } = useAssignmentLabels()
  const { room, name } = request
  const offers = otherTermOffers(request.alsoInTerms, room.name)
  const hasTerms = request.moveSourceRoomId
    ? offers.some(({ match }) => match !== null)
    : offers.length > 0
  // What the organizer ticked or unticked by hand; everything else follows the carried choice.
  const [toggles, setToggles] = useState<Record<string, boolean>>({})
  const isOn = ({ other, state }: (typeof offers)[number]): boolean =>
    state !== "missing" &&
    (toggles[other.termId] ??
      (request.checkedTermIds ? request.checkedTermIds.includes(other.termId) : true))
  const checked = offers.filter(isOn)
  const isFullHere = freeBedCount(room) === 0
  const { save, mutation, confirmation } = useSaveRoomSelection({
    eventId,
    termId: term.termId,
    applicationTermId: request.applicationTermId,
    name,
    room,
    sourceRoom: request.sourceRoom,
    moveSourceRoomId: request.moveSourceRoomId,
    isMove: request.isMove,
    isLockConfirmed: request.isLockConfirmed,
    isExtraBedConfirmed: !request.moveSourceRoomId || isFullHere,
    checked,
    onDone: (result) => {
      onDone(result)
      onClose()
    },
  })
  const isPending = mutation.isPending
  const isBedAdded = isFullHere || checked.some(({ state }) => state === "full")
  const rows: [string, string, boolean?][] = [
    [t("extraBedDialog.person"), name],
    [t("extraBedDialog.room"), roomTitle(room)],
    ...(hasTerms
      ? []
      : ([
          [t("extraBedDialog.term"), termLine(term)],
          [
            t("extraBedDialog.bedsAfter"),
            t("extraBedDialog.bedsAfterValue", { beds: room.beds }),
            true,
          ],
        ] as [string, string, boolean?][])),
  ]
  // With one term the text under the table is the only one, so it describes the dialog.
  const Explain = hasTerms ? "p" : DialogDescription
  const toggleTerm = (id: string, isChecked: boolean) =>
    setToggles((current) => ({ ...current, [id]: isChecked }))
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
          <dl className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
            {rows.map(([label, value, isKey]) => (
              <div
                key={label}
                className="flex items-start justify-between gap-4 px-4 py-2.5"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd
                  className={cn("text-right break-words", isKey ? "font-semibold" : "font-medium")}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {hasTerms ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
              <p className="text-sm font-medium">{t("extraBedDialog.terms")}</p>
              <ul className="flex flex-col gap-3">
                <ExtraBedTermRow
                  id={term.termId}
                  label={t("extraBedDialog.thisTerm", { term: termLine(term) })}
                  kind={isFullHere ? "bed" : "free"}
                  isChecked
                  isDisabled
                  onChange={toggleTerm}
                />
                {offers.map((offer) => (
                  <ExtraBedTermRow
                    key={offer.other.termId}
                    id={offer.other.termId}
                    label={termLine(offer.other)}
                    kind={offer.state === "full" ? "bed" : offer.state}
                    isChecked={isOn(offer)}
                    isDisabled={offer.state === "missing"}
                    moveOffer={request.moveSourceRoomId ? offer : undefined}
                    onChange={toggleTerm}
                  />
                ))}
              </ul>
            </div>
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
