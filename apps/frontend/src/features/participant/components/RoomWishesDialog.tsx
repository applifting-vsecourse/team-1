import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { notify } from "@/lib/notify"
import { applicationsKeyOf } from "@/lib/queryKeys"
import { termLine } from "@/lib/term-label"

import { saveRoomWishes } from "@/features/participant/api/applications"
import type { WishesTerm } from "@/features/participant/components/RoomWishes"

const MAX_WISHES = 3
const MAX_NAME_LENGTH = 100

/** Enter, change or delete the roommate wishes of one term; the same save as the organizer's card. */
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
  const client = useQueryClient()
  const saved = term.roomWishes ?? []
  const [names, setNames] = useState(() =>
    Array.from({ length: MAX_WISHES }, (_, index) => saved[index] ?? ""),
  )
  const mutation = useMutation({
    mutationFn: (next: string[]) =>
      saveRoomWishes(applicationId, term.termId, next, false, "participant"),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: applicationsKeyOf("participant") })
      onClose()
    },
    onError: () => notify.error(t("detail.steps.wishesSaveFailed")),
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        // A tap beside the dialog would throw away the names being typed.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("roomWishes.title")}</DialogTitle>
          <DialogDescription>{termLine(term)}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate(names.map((name) => name.trim()).filter((name) => name !== ""))
          }}
        >
          <p className="text-sm text-muted-foreground">{t("roomWishes.hint")}</p>
          {names.map((name, index) => {
            const id = `wishes-${term.termId}-${index}`
            return (
              <div
                key={id}
                className="flex flex-col gap-2"
              >
                <Label htmlFor={id}>{t("roomWishes.nameLabel", { n: index + 1 })}</Label>
                <Input
                  id={id}
                  value={name}
                  maxLength={MAX_NAME_LENGTH}
                  placeholder={t("roomWishes.placeholder")}
                  onChange={(event) =>
                    setNames(names.map((item, i) => (i === index ? event.target.value : item)))
                  }
                />
              </div>
            )
          })}
          <DialogFooter>
            {saved.length > 0 ? (
              <PendingButton
                isPending={mutation.isPending}
                type="button"
                variant="destructive"
                size="lg"
                onClick={() => mutation.mutate([])}
              >
                {t("roomWishes.delete")}
              </PendingButton>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
            >
              {t("roomWishes.cancel")}
            </Button>
            <PendingButton
              isPending={mutation.isPending}
              type="submit"
              size="lg"
            >
              {t("roomWishes.save")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
