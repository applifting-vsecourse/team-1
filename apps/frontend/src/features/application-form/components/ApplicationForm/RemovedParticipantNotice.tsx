import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { RemovedParticipant } from "@/features/application-form/components/ApplicationForm/hooks/useParticipantList"

export function RemovedParticipantNotice({
  removed,
  onUndo,
}: {
  removed: RemovedParticipant
  onUndo: () => void
}) {
  const { t } = useTranslation("applicationForm")
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-strong bg-secondary p-4 nested:border-border">
      <p role="status">
        {removed.person.firstName.trim() && removed.person.lastName.trim() && removed.person.gender
          ? t(removed.person.gender === "FEMALE" ? "review.removedFemale" : "review.removedMale", {
              name: `${removed.person.firstName} ${removed.person.lastName}`,
            })
          : t("review.removed", { number: removed.index + 1 })}
      </p>
      <Button
        type="button"
        variant="link"
        onClick={onUndo}
      >
        {t("review.undo")}
      </Button>
    </div>
  )
}
