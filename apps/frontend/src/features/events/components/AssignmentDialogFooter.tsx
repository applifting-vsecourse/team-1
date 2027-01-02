import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import {
  hasOfferLock,
  joinList,
  singleLockedRoom,
  termLine,
  type OtherTermOffer,
} from "@/features/events/lib/room-assignment-terms"

import { AssignmentSaveError } from "./AssignmentSaveError"

export function AssignmentDialogFooter({
  isRoomStep,
  onBack,
  selected,
  checked,
  isMove,
  isExtraBedNeeded,
  isPending,
  isLoadingOptions,
  error,
}: {
  isRoomStep: boolean
  onBack?: () => void
  selected: AssignmentRoom | undefined
  checked: OtherTermOffer[]
  isMove: boolean
  isExtraBedNeeded: boolean
  isPending: boolean
  isLoadingOptions: boolean
  error: Error | null
}) {
  const { t } = useTranslation(["events", "common"])
  const { freeBedsLabel } = useAssignmentLabels()
  const full = checked.filter(({ state }) => state === "full")
  const locked = isMove ? checked.filter(hasOfferLock) : []
  const [firstLock] = locked
  const and = t("roomAssignments.and")
  const lockedRoom = firstLock && locked.length === 1 ? singleLockedRoom(firstLock) : undefined
  const lockNote = !firstLock
    ? null
    : lockedRoom
      ? t("roomLock.otherRoomSummary", { term: termLine(firstLock.other), room: lockedRoom.name })
      : t("roomLock.otherTermsSummary", {
          terms: joinList(
            locked.map(({ other }) => termLine(other)),
            and,
          ),
        })
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-3 border-t border-border pt-4",
        !isMove && "sm:[@media(max-height:480px)]:gap-2 sm:[@media(max-height:480px)]:pt-2",
      )}
    >
      {error ? (
        <AssignmentSaveError
          error={error}
          hasMoreTerms={checked.length > 0}
        />
      ) : null}
      {selected ? (
        <div
          className={cn(
            "flex flex-col gap-1 rounded-lg bg-accent p-3 text-sm text-accent-foreground",
            isMove && "rounded-md",
            !isMove && !full.length && !lockNote && "max-sm:hidden",
          )}
        >
          <p className={cn("font-semibold", !isMove && "hidden sm:block")}>
            {onBack
              ? t("roomGroup.moveSummary", {
                  room: selected.name,
                  terms: checked.length + 1,
                })
              : t("roomAssignments.pickedRoom", {
                  room: selected.name,
                  free: freeBedsLabel(selected),
                })}
          </p>
          {full.length > 0 ? (
            <p className="font-medium">
              {t("roomAssignments.alsoExtraBed", {
                count: full.length,
                terms: joinList(
                  full.map(({ other }) => termLine(other)),
                  and,
                ),
              })}
            </p>
          ) : null}
          {lockNote ? <p className="font-medium">{lockNote}</p> : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("roomAssignments.nothingPicked")}</p>
      )}
      <DialogFooter
        className={isMove ? "[&>button[data-size=lg]]:min-h-12" : "flex-row justify-end gap-2"}
      >
        {onBack ? (
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={onBack}
            disabled={isPending}
          >
            {t("common:dialogStep.back")}
          </Button>
        ) : (
          <DialogClose asChild>
            <Button
              type="button"
              variant={isMove ? "outline" : "ghost"}
              size="lg"
              disabled={isPending}
            >
              {t("roomAssignments.cancel")}
            </Button>
          </DialogClose>
        )}
        <PendingButton
          isPending={isPending}
          type="submit"
          size="lg"
          className={isMove ? undefined : "max-sm:flex-1 sm:w-55"}
          disabled={isPending || !selected || isLoadingOptions}
          onClick={(event) => {
            // The same submit button advances to step two and then saves the move.
            if (onBack && event.detail > 1) event.preventDefault()
          }}
        >
          {t(
            isRoomStep || isExtraBedNeeded || lockNote
              ? "roomAssignments.continue"
              : isMove
                ? "roomAssignments.moveSave"
                : "roomAssignments.save",
          )}
        </PendingButton>
      </DialogFooter>
    </div>
  )
}
