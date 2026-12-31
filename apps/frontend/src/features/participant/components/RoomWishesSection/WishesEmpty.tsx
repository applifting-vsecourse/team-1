import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { WriterRole } from "@/features/participant/api/applications"
import { DeclineWishes } from "@/features/participant/components/DeclineWishes"
import type { WishesTerm } from "@/features/participant/lib/room-wishes"

/** No names yet: the way to add them, or to say there are none. */
export function WishesEmpty({
  applicationId,
  term,
  writer,
  onStartEditing,
}: {
  applicationId: string
  term: WishesTerm
  writer: WriterRole
  onStartEditing: () => void
}) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex flex-col items-start gap-4">
      <p>
        {/* The organizer reads about the participant, not about themselves (D-203). */}
        {writer === "organizer"
          ? t(term.noRoomWishes ? "organizerArrangements.declined" : "organizerArrangements.empty")
          : t("roomWishes.empty")}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          size="lg"
          disabled={term.termEditable === false}
          onClick={onStartEditing}
        >
          {t("roomWishes.add")}
        </Button>
        {term.canDecline && term.termEditable !== false ? (
          <DeclineWishes
            applicationId={applicationId}
            termId={term.termId}
            writer={writer}
          />
        ) : null}
      </div>
    </div>
  )
}
