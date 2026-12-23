import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { termLine } from "@/features/events/components/room-assignment-terms"
import { RoomGroupTerm } from "@/features/events/components/RoomGroupTerm"
import type { GroupDestination, GroupTerm } from "@/features/events/lib/room-group-selection"

export type GroupPickerProps = {
  sourceTerm: { startsOn: string; endsOn: string }
  roomName: string
  roomSummary: string
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}

// Figma: Výchozí a vlastní výběr · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-68319
export function RoomGroupPicker({
  roomName,
  roomSummary,
  sourceTerm,
  participantNames,
  terms,
  destinations,
  checked,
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
  terms: GroupTerm[]
  destinations: GroupDestination[]
  checked: ReadonlySet<string>
  isPending: boolean
  isConfirmationNeeded: boolean
  onToggle: (id: string, value: boolean) => void
  onSubmit: () => void
  error: React.ReactNode
  reloadLabel?: string
}) {
  const { t } = useTranslation("events")
  const total = destinations.reduce((sum, { people }) => sum + people.length, 0)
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
        <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain">
          <DialogDescription className="text-muted-foreground">
            {t("roomGroup.description", { term: termLine(sourceTerm) })}
          </DialogDescription>
          <div className="rounded-md border border-border p-3 text-sm">
            <p className="font-medium">{roomSummary}</p>
            {participantNames && <p className="text-muted-foreground">{participantNames}</p>}
          </div>
          {terms.length > 0 ? (
            <section
              aria-label={t("roomGroup.terms")}
              className="space-y-3"
            >
              <h3 className="text-sm font-medium">{t("roomGroup.terms")}</h3>
              {terms.map((term) => (
                <RoomGroupTerm
                  key={term.termId}
                  term={term}
                  roomName={roomName}
                  checked={checked}
                  extraBeds={
                    destinations.find(({ termId }) => termId === term.termId)?.extraBeds ?? 0
                  }
                  onToggle={onToggle}
                />
              ))}
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">{t("roomGroup.noCandidates")}</p>
          )}
        </div>
        <div className="shrink-0 space-y-3 border-t border-border pt-3">
          {error}
          <div
            className="space-y-1 rounded-md bg-accent p-3 text-sm"
            role="status"
          >
            <p className="font-semibold">
              {t("roomGroup.selected", {
                assignments: t("roomGroup.assignments", { count: total }),
                terms: t("roomGroup.termContext", { count: destinations.length }),
              })}
            </p>
            {destinations
              .filter(({ extraBeds }) => extraBeds > 0)
              .map((term) => (
                <p key={term.termId}>
                  {t("roomGroup.bedsSummary", {
                    term: termLine(term),
                    beds: t("roomGroup.beds", { count: term.extraBeds }),
                  })}
                </p>
              ))}
            {destinations.some(
              ({ lockedRooms, people }) =>
                lockedRooms.size || people.some(({ roomAssignment }) => roomAssignment?.isLocked),
            ) && <p>{t("roomGroup.lockSummary")}</p>}
          </div>
          <DialogFooter>
            <Button
              size="lg"
              variant="outline"
              disabled={isPending}
              onClick={onClose}
            >
              {t("roomAssignments.cancel")}
            </Button>
            <PendingButton
              size="lg"
              isPending={isPending}
              disabled={(!total && !reloadLabel) || isPending}
              onClick={onSubmit}
            >
              {reloadLabel ??
                t(isConfirmationNeeded ? "roomAssignments.continue" : "roomAssignments.save")}
            </PendingButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
