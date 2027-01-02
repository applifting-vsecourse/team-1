import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { cn } from "@/lib/utils"

import { AssignmentOtherTerms } from "@/features/events/components/AssignmentOtherTerms"
import { AssignmentRoomChoices } from "@/features/events/components/AssignmentRoomChoices"
import type {
  AssignmentSteps,
  AssignRoomDialogProps,
} from "@/features/events/components/AssignRoomDialog/hooks/useAssignRoomSteps"
import { ParticipantGenderIcon } from "@/features/events/components/ParticipantGenderIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { termLine } from "@/features/events/lib/room-assignment-terms"

import { useAssignmentScroll } from "./hooks/useAssignmentScroll"

export function AssignmentStepContent({
  steps,
  target,
  term,
  rooms,
}: Pick<AssignRoomDialogProps, "target" | "term" | "rooms"> & { steps: AssignmentSteps }) {
  const { t } = useTranslation("events")
  const { statusLabel, roomTitle } = useAssignmentLabels()
  const { selection, isChoosingTerms, isRoomStep } = steps
  const { selected, current, options, isMove } = selection
  const { contentRef, listRef, termsRef } = useAssignmentScroll(
    isChoosingTerms ? undefined : selected?.id,
  )
  const otherTerms = !isRoomStep && (
    <AssignmentOtherTerms
      roomName={selected?.name ?? ""}
      offers={selection.offers}
      checked={selection.checked}
      isMove={isMove}
      onChange={selection.toggleTerm}
    />
  )
  return (
    // Everything above the footer scrolls in a window too low for it, so the buttons are never cut off.
    <div
      ref={contentRef}
      className="flex min-h-0 flex-1 flex-col gap-[inherit] overflow-y-auto overscroll-contain"
    >
      <div
        className={cn(
          "flex shrink-0 flex-col gap-0.5 rounded-lg border border-border px-3 py-2.5",
          isMove && "rounded-md",
        )}
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <ParticipantGenderIcon gender={target.gender} />
          <span className="min-w-0 wrap-anywhere">{target.name}</span>
        </span>
        <span className="text-sm text-muted-foreground">
          {isChoosingTerms ? (
            termLine(term) + " · " + current?.name + " → " + selected?.name
          ) : (
            <>
              {statusLabel(target.status)}
              {current ? ` · ${t("roomAssignments.nowIn", { room: roomTitle(current) })}` : ""}
            </>
          )}
        </span>
      </div>
      <div
        ref={listRef}
        className={cn(
          "relative flex flex-col gap-3 overflow-y-auto overscroll-contain",
          isMove
            ? "min-h-0 flex-1"
            : "min-h-24 shrink-[1000] grow basis-auto [@media(max-height:560px)]:min-h-16",
        )}
      >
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
        {isChoosingTerms && otherTerms}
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
      {/* Scrolling past the terms must still let the user reach the rooms in a short window. */}
      {!isChoosingTerms && (
        <div
          ref={termsRef}
          className="max-h-[30dvh] min-h-16 overflow-y-auto empty:hidden"
        >
          {otherTerms}
        </div>
      )}
    </div>
  )
}
