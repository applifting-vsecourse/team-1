import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { AssignmentSaveError } from "@/features/events/components/AssignmentSaveError"
import type { RoomGroupSteps } from "@/features/events/components/RoomGroupDialog/hooks/useRoomGroupSteps"
import { RoomGroupStepsContent } from "@/features/events/components/RoomGroupDialog/RoomGroupStepsContent"
import { RoomGroupSummary } from "@/features/events/components/RoomGroupDialog/RoomGroupSummary"

export type GroupPickerProps = {
  roomName: string
  roomSummary: string
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}

// Figma: Výchozí a vlastní výběr · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-68319
// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28425-61416 (61731 mobile, 61956 / 62255 step two)
export function RoomGroupPicker({
  roomName,
  roomSummary,
  participantNames,
  picker,
  isPending,
  isConfirmationNeeded,
  onToggle,
  onSubmit,
  onClose,
  onCloseAutoFocus,
  error,
  reloadLabel,
}: GroupPickerProps & {
  participantNames: string
  picker: RoomGroupSteps
  isPending: boolean
  isConfirmationNeeded: boolean
  onToggle: (id: string, value: boolean) => void
  onSubmit: () => void
  error: Error | null
  reloadLabel?: string
}) {
  const { t } = useTranslation(["events", "common"])
  const { isChoosingPeople, destinations, selectedTerms } = picker
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="flex flex-col gap-4 overflow-hidden p-4 sm:max-w-160 sm:p-6"
        closeButtonDisabled={isPending}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("roomGroup.title", { room: roomName })}</DialogTitle>
        </DialogHeader>
        <RoomGroupStepsContent
          roomName={roomName}
          roomSummary={roomSummary}
          participantNames={participantNames}
          picker={picker}
          onToggle={onToggle}
        />
        <div className="shrink-0 space-y-3 border-t border-border pt-3">
          {isChoosingPeople && error && (
            <AssignmentSaveError
              error={error}
              hasMoreTerms
            />
          )}
          <RoomGroupSummary
            destinations={destinations}
            termCount={selectedTerms.size}
            isChoosingPeople={isChoosingPeople}
          />
          <DialogFooter>
            <Button
              size="lg"
              variant="outline"
              disabled={isPending}
              onClick={isChoosingPeople ? picker.chooseTerms : onClose}
            >
              {isChoosingPeople ? t("common:dialogStep.back") : t("roomAssignments.cancel")}
            </Button>
            <PendingButton
              size="lg"
              isPending={isPending}
              disabled={
                isPending ||
                (isChoosingPeople ? !destinations.length && !reloadLabel : !selectedTerms.size)
              }
              onClick={(event) => {
                if (event.detail > 1) return
                if (isChoosingPeople) onSubmit()
                else picker.choosePeople()
              }}
            >
              {!isChoosingPeople
                ? t("roomAssignments.continue")
                : (reloadLabel ??
                  t(isConfirmationNeeded ? "roomAssignments.continue" : "roomAssignments.save"))}
            </PendingButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
