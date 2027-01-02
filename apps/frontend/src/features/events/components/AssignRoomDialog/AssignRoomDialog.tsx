import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { AssignmentDialogFooter } from "@/features/events/components/AssignmentDialogFooter"
import { termLine } from "@/features/events/lib/room-assignment-terms"

import { AssignmentStepContent } from "./AssignmentStepContent"
import { useAssignRoomSteps, type AssignRoomDialogProps } from "./hooks/useAssignRoomSteps"

// Figma: Přesunout účastníka · další termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242684 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242958
// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28425-59898 (60317 mobile, 60661 / 61078 step two)
export function AssignRoomDialog(props: AssignRoomDialogProps) {
  const { t } = useTranslation("events")
  const { term, rooms, target, onClose } = props
  const steps = useAssignRoomSteps(props)
  const { selection, isPending, isLoadingOptions, hasSteps, isRoomStep, isChoosingTerms } = steps
  const { isMove, selected, mutation, confirmation } = selection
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
        onOpenAutoFocus={(event) => {
          // Focusing the first button would open the participant's tooltip on entry.
          if (event.target instanceof HTMLElement) {
            event.preventDefault()
            event.target.focus({ preventScroll: true })
          }
        }}
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-hidden bg-card p-4 sm:max-h-[90dvh] sm:max-w-160 sm:gap-4 sm:p-6",
          isMove
            ? "gap-4 sm:max-h-[calc(100dvh-2rem)] sm:gap-5 max-sm:[&>[data-slot=dialog-title]]:pr-16"
            : "sm:[@media(max-height:480px)]:max-h-[calc(100dvh-2rem)] sm:[@media(max-height:480px)]:gap-2 sm:[@media(max-height:480px)]:py-3",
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
          className={cn(
            "flex min-h-0 flex-1 flex-col",
            isMove ? "gap-3 sm:gap-4" : "gap-[inherit]",
          )}
          onSubmit={(event) => {
            event.preventDefault()
            steps.submit()
          }}
        >
          <AssignmentStepContent
            steps={steps}
            target={target}
            term={term}
            rooms={rooms}
          />
          <AssignmentDialogFooter
            selected={selected}
            checked={isRoomStep ? [] : selection.checked}
            onBack={steps.onBack}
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
