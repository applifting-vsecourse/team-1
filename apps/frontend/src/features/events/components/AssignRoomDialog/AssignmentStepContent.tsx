import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { cn } from "@/lib/utils"

import { AssignmentOtherTerms } from "@/features/events/components/AssignmentOtherTerms"
import { AssignmentRoomChoices } from "@/features/events/components/AssignmentRoomChoices"
import type {
  AssignmentSteps,
  AssignRoomDialogProps,
} from "@/features/events/components/AssignRoomDialog/hooks/useAssignRoomSteps"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { termLine } from "@/features/events/lib/room-assignment-terms"

export function AssignmentStepContent({
  steps,
  target,
  term,
  rooms,
}: Pick<AssignRoomDialogProps, "target" | "term" | "rooms"> & { steps: AssignmentSteps }) {
  const { t } = useTranslation("events")
  const { genderLabel, statusLabel, roomTitle } = useAssignmentLabels()
  const { selection, isChoosingTerms, isRoomStep } = steps
  const { selected, current, options, isMove } = selection
  const contentRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const termsRef = useRef<HTMLDivElement>(null)
  // The other terms and the footer grow only after a pick and can push them or the picked row out of view.
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const observer = new ResizeObserver(() => {
      termsRef.current?.scrollIntoView({ block: "nearest" })
      // Last, so the picked row wins when the window is too low for both.
      const picked = list.querySelector('[role="radio"][aria-checked="true"]')
      picked?.closest("label")?.scrollIntoView({ block: "nearest" })
    })
    for (const element of [contentRef.current, list, termsRef.current]) {
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])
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
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain sm:gap-4"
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
      <div
        ref={listRef}
        className={cn(
          "flex flex-col gap-3 overflow-y-auto overscroll-contain",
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
      {/* Outside the scrolling list, so a ticked term is never out of sight; scrolls only when there are many. */}
      {!isChoosingTerms && (
        <div
          ref={termsRef}
          className="max-h-[30dvh] min-h-16 overflow-y-auto overscroll-contain empty:hidden"
        >
          {otherTerms}
        </div>
      )}
    </div>
  )
}
