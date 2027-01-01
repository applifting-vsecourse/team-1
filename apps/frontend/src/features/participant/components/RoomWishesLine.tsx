import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { DeclineWishes } from "@/features/participant/components/DeclineWishes"
import { RoomWishesDialog } from "@/features/participant/components/RoomWishesDialog"
import { TermDetailRow } from "@/features/participant/components/TermDetailRow"
import type { WishesTerm } from "@/features/participant/lib/room-wishes"

/** „Přání spolubydlení“ in an opened term row: the names, or the link that opens the dialog to enter them. */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
export function RoomWishesLine({
  applicationId,
  term,
}: {
  applicationId: string
  term: WishesTerm
}) {
  const { t } = useTranslation("participant")
  const [isOpen, setIsOpen] = useState(false)
  const saved = term.roomWishes ?? []
  const isClosed = term.termEditable === false

  return (
    <TermDetailRow
      label={t("termDetail.roomWishes")}
      action={
        <Button
          type="button"
          variant="outline"
          className="sm:w-55"
          disabled={isClosed}
          onClick={() => setIsOpen(true)}
        >
          {t(saved.length > 0 ? "termDetail.edit" : "termDetail.enterWishes")}
        </Button>
      }
    >
      {saved.length > 0 ? (
        saved.join(", ")
      ) : (
        <span className="text-muted-foreground">
          {t(term.noRoomWishes ? "termDetail.noWishes" : "termDetail.notEntered")}
        </span>
      )}
      {term.canDecline && saved.length === 0 && !isClosed ? (
        <div>
          <DeclineWishes
            applicationId={applicationId}
            termId={term.termId}
            writer="participant"
            variant="ghost"
          />
        </div>
      ) : null}
      {isOpen ? (
        <RoomWishesDialog
          applicationId={applicationId}
          term={term}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </TermDetailRow>
  )
}
