import { useIsMutating } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { termLine } from "@/lib/term-label"

import { participantApplicationKeys } from "@/features/participant/api/queryKeys"
import type { WishesTerm } from "@/features/participant/components/RoomWishes"
import { RoomWishesForm } from "@/features/participant/components/RoomWishesForm"

/** Enter, change or delete the roommate wishes of one term. */
// Figma (Design system v2): #506 Přihlašovatel · Zadat přání · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-13607 (mobile 24910-13753)
export function RoomWishesDialog({
  applicationId,
  term,
  onClose,
}: {
  applicationId: string
  term: WishesTerm
  onClose: () => void
}) {
  const { t } = useTranslation("participant")
  const isPending =
    useIsMutating({
      mutationKey: participantApplicationKeys.roomWishes(applicationId, term.termId),
    }) > 0

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        closeButtonDisabled={isPending}
        // A tap beside the dialog would throw away the names being typed.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("roomWishes.title")}</DialogTitle>
          <DialogDescription>{termLine(term)}</DialogDescription>
        </DialogHeader>
        <RoomWishesForm
          applicationId={applicationId}
          term={term}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  )
}
