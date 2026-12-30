import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DialogStep } from "@/components/molecules/DialogStep"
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
// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28425-61416 (61731 mobile, 61956 / 62255 step two)
export function RoomGroupPicker({
  roomName,
  roomSummary,

  isInitialPeopleStep,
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
  isInitialPeopleStep: boolean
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
  const { t } = useTranslation(["events", "common"])
  const [selectedTerms, setSelectedTerms] = useState(
    () =>
      new Set(
        terms
          .filter((term) => term.room && term.people.some((person) => checked.has(person.id)))
          .map((term) => term.termId),
      ),
  )
  const [isChoosingPeople, setChoosingPeople] = useState(isInitialPeopleStep)
  const shownTerms = isChoosingPeople
    ? terms.filter((term) => selectedTerms.has(term.termId))
    : terms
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
          <DialogStep
            step={isChoosingPeople ? 2 : 1}
            total={2}
            title={t(isChoosingPeople ? "roomGroup.peopleStep" : "roomGroup.termsStep")}
          />
          <DialogDescription className="text-muted-foreground">
            {isChoosingPeople
              ? t("roomGroup.peopleInstructions", { room: roomName })
              : t("roomGroup.termsInstructions")}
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
              {shownTerms.map((term) => (
                <RoomGroupTerm
                  key={term.termId}
                  term={term}
                  roomName={roomName}
                  isTermStep={!isChoosingPeople}
                  checked={checked}
                  isTermSelected={selectedTerms.has(term.termId)}
                  onToggle={onToggle}
                  onToggleTerm={(isSelected) =>
                    setSelectedTerms((previous) => {
                      const next = new Set(previous)
                      if (isSelected) next.add(term.termId)
                      else next.delete(term.termId)
                      return next
                    })
                  }
                  extraBeds={
                    destinations.find(({ termId }) => termId === term.termId)?.extraBeds ?? 0
                  }
                />
              ))}
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">{t("roomGroup.noCandidates")}</p>
          )}
        </div>
        <div className="shrink-0 space-y-3 border-t border-border pt-3">
          {isChoosingPeople && error}
          <div
            className="space-y-1 rounded-md bg-accent p-3 text-sm"
            role="status"
          >
            {!isChoosingPeople ? (
              <p className="font-semibold">
                {t("roomGroup.selectedTerms", { count: selectedTerms.size })}
              </p>
            ) : (
              <>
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
                    lockedRooms.size ||
                    people.some(({ roomAssignment }) => roomAssignment?.isLocked),
                ) && <p>{t("roomGroup.lockSummary")}</p>}
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              size="lg"
              variant="outline"
              disabled={isPending}
              onClick={isChoosingPeople ? () => setChoosingPeople(false) : onClose}
            >
              {isChoosingPeople ? t("common:dialogStep.back") : t("roomAssignments.cancel")}
            </Button>
            <PendingButton
              size="lg"
              isPending={isPending}
              disabled={
                isPending || (isChoosingPeople ? !total && !reloadLabel : !selectedTerms.size)
              }
              onClick={() => {
                if (isChoosingPeople) {
                  onSubmit()
                  return
                }
                for (const term of terms) {
                  if (!selectedTerms.has(term.termId)) {
                    for (const person of term.people) {
                      if (checked.has(person.id)) onToggle(person.id, false)
                    }
                  }
                }
                setChoosingPeople(true)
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
