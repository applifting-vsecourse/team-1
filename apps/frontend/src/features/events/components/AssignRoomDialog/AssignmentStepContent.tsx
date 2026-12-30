import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { cn } from "@/lib/utils"

import { AssignmentOtherTerms } from "@/features/events/components/AssignmentOtherTerms"
import { AssignmentRoomChoices } from "@/features/events/components/AssignmentRoomChoices"
import type {
  AssignmentSteps,
  AssignRoomDialogProps,
} from "@/features/events/components/AssignRoomDialog/hooks/useAssignRoomSteps"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"
import { termLine } from "@/features/events/components/room-assignment-terms"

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
  return (
    <>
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
    </>
  )
}
