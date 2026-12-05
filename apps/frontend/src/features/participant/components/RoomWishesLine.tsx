import { useState } from "react"
import { useTranslation } from "react-i18next"

import { DetailLine } from "@/components/molecules/DetailLine"
import { Button } from "@/components/ui/button"

import { DeclineWishes, type WishesTerm } from "@/features/participant/components/RoomWishes"
import { RoomWishesDialog } from "@/features/participant/components/RoomWishesDialog"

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
    <DetailLine label={t("termDetail.roomWishes")}>
      <span className="flex flex-wrap items-center gap-x-4">
        {saved.length > 0 ? <span>{saved.join(", ")}</span> : null}
        {saved.length === 0 && term.noRoomWishes ? <span>{t("termDetail.noWishes")}</span> : null}
        <Button
          type="button"
          variant="link"
          className="h-control px-0 font-medium underline"
          disabled={isClosed}
          onClick={() => setIsOpen(true)}
        >
          {t(saved.length > 0 ? "termDetail.edit" : "termDetail.enterWishes")}
        </Button>
        {term.canDecline && !isClosed ? (
          <DeclineWishes
            applicationId={applicationId}
            termId={term.termId}
            writer="participant"
          />
        ) : null}
      </span>
      {isOpen ? (
        <RoomWishesDialog
          applicationId={applicationId}
          term={term}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </DetailLine>
  )
}
