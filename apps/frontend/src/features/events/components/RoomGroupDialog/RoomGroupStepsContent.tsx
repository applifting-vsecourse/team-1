import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { DialogDescription } from "@/components/ui/dialog"

import type { RoomGroupSteps } from "@/features/events/components/RoomGroupDialog/hooks/useRoomGroupSteps"
import { RoomGroupTerm } from "@/features/events/components/RoomGroupDialog/RoomGroupTerm"

export function RoomGroupStepsContent({
  roomName,
  roomSummary,
  participantNames,
  picker,
  onToggle,
}: {
  roomName: string
  roomSummary: string
  participantNames: string
  picker: RoomGroupSteps
  onToggle: (id: string, isChecked: boolean) => void
}) {
  const { t } = useTranslation("events")
  const { terms, checked, isChoosingPeople, selectedTerms, destinations } = picker
  return (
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
          {terms.map((term) => (
            <RoomGroupTerm
              key={term.termId}
              term={term}
              isTermStep={!isChoosingPeople}
              checked={checked}
              isTermSelected={selectedTerms.has(term.termId)}
              onToggle={onToggle}
              onToggleTerm={(isSelected) => picker.toggleTerm(term.termId, isSelected)}
              extraBeds={destinations.find(({ termId }) => termId === term.termId)?.extraBeds ?? 0}
            />
          ))}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">{t("roomGroup.noCandidates")}</p>
      )}
    </div>
  )
}
