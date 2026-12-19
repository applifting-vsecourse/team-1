import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

import {
  assignRoom,
  type AssignmentOtherTerm,
  type AssignmentRoom,
} from "@/features/events/api/room-assignments"
import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import {
  freeBedCount,
  useAssignmentLabels,
} from "@/features/events/components/room-assignment-labels"
import { otherTermOffers, termLine } from "@/features/events/components/room-assignment-terms"
import { useRoomLockConfirmation } from "@/features/events/hooks/useRoomLockConfirmation"

/** Who goes into the full room, and whether they are moved from another room. */
export type ExtraBedRequest = {
  applicationTermId: string
  name: string
  isMove: boolean
  isLockConfirmed?: boolean
  room: AssignmentRoom
  sourceRoom?: AssignmentRoom
  /** Other terms of the participant; empty for a move and for a participant in one term. */
  alsoInTerms: AssignmentOtherTerm[]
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
  onDone: (result: { room: AssignmentRoom; isMoved: boolean }) => void
}) {
  const { t } = useTranslation("events")
  const { roomTitle } = useAssignmentLabels()
  const { room, name } = request
  const offers = otherTermOffers(request.alsoInTerms, room.name)
  const hasTerms = offers.length > 0
  // What the organizer ticked or unticked by hand; everything else follows the carried choice.
  const [toggles, setToggles] = useState<Record<string, boolean>>({})
  const isOn = ({ other, state }: (typeof offers)[number]): boolean =>
    state !== "missing" &&
    (toggles[other.termId] ??
      (request.checkedTermIds ? request.checkedTermIds.includes(other.termId) : true))
  const checked = offers.filter(isOn)
  const alsoIds = checked.map(({ other }) => other.termId)
  const isFullHere = freeBedCount(room) === 0
  const mutation = useMutation({
    mutationFn: (confirmedRoomIds: string[]) => {
      const args = [
        eventId,
        term.termId,
        request.applicationTermId,
        room.id,
        alsoIds,
        true,
      ] as const
      if (confirmedRoomIds.length) {
        return assignRoom(...args, request.isLockConfirmed, confirmedRoomIds)
      }
      return request.isLockConfirmed ? assignRoom(...args, true) : assignRoom(...args)
    },
  })
  const isPending = mutation.isPending
  const roomLock = useRoomLockConfirmation()
  const confirm = () => {
    if (isPending) return
    roomLock.confirm(
      {
        rooms: [request.sourceRoom, room, ...checked.map(({ match }) => match)],
        kind: request.isMove ? "move" : "assign",
        name,
        destination: room.name,
      },
      (confirmedRoomIds) =>
        mutation.mutate(confirmedRoomIds, {
          onSuccess: () => {
            onDone({ room, isMoved: request.isMove })
            onClose()
          },
        }),
    )
  }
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
  const termRow = (
    id: string,
    label: string,
    kind: "bed" | "free" | "missing",
    beds: number,
    state: { isChecked: boolean; isLocked: boolean },
  ) => {
    const isOff = !state.isChecked && kind !== "missing"
    return (
      <li
        key={id}
        className="flex items-start gap-3"
      >
        <Checkbox
          id={`extra-${id}`}
          checked={state.isChecked}
          disabled={state.isLocked}
          onCheckedChange={(value) =>
            setToggles((current) => ({ ...current, [id]: value === true }))
          }
        />
        <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-[1fr_auto] sm:gap-x-3">
          <Label
            htmlFor={`extra-${id}`}
            className="text-base font-normal sm:col-start-1 sm:row-start-1"
          >
            {label}
          </Label>
          <Badge
            variant={
              isOff || kind === "missing" ? "secondary" : kind === "bed" ? "warning" : "success"
            }
            className="justify-self-start sm:col-start-2 sm:row-start-1"
          >
            {t(
              isOff
                ? "extraBedDialog.badgeOff"
                : kind === "bed"
                  ? "extraBedDialog.badgeBed"
                  : kind === "free"
                    ? "extraBedDialog.badgeFree"
                    : "extraBedDialog.badgeSkipped",
            )}
          </Badge>
          <p className="text-sm text-muted-foreground sm:col-start-1 sm:row-start-2">
            {kind === "bed"
              ? t("extraBedDialog.bedsNote", { beds })
              : kind === "free"
                ? t("extraBedDialog.freeNote")
                : t("extraBedDialog.missingNote")}
          </p>
        </div>
      </li>
    )
  }
  if (roomLock.dialog) return roomLock.dialog
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-hidden bg-card p-4 sm:max-h-[90dvh] sm:max-w-160 sm:gap-4 sm:p-6">
        <DialogTitle>
          {hasTerms
            ? t("extraBedDialog.titleTerms", { room: room.name })
            : t("extraBedDialog.title", { room: room.name })}
        </DialogTitle>
        <DialogDescription className="text-base">
          {t(hasTerms ? "extraBedDialog.descriptionTerms" : "extraBedDialog.description")}
        </DialogDescription>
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
                {termRow(
                  term.termId,
                  t("extraBedDialog.thisTerm", { term: termLine(term) }),
                  isFullHere ? "bed" : "free",
                  room.beds,
                  { isChecked: true, isLocked: true },
                )}
                {offers.map((offer) =>
                  termRow(
                    offer.other.termId,
                    termLine(offer.other),
                    offer.state === "full" ? "bed" : offer.state,
                    offer.match?.beds ?? 0,
                    { isChecked: isOn(offer), isLocked: offer.state === "missing" },
                  ),
                )}
              </ul>
            </div>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t(hasTerms ? "extraBedDialog.explainTerms" : "extraBedDialog.explain")}
          </p>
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
              onClick={() => void confirm()}
            >
              {t(isBedAdded ? "extraBedDialog.confirm" : "roomAssignments.save")}
            </PendingButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
