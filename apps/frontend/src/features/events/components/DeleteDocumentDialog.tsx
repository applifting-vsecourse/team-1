import { useMutation } from "@tanstack/react-query"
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
import { notify } from "@/lib/notify"

import { deleteEventDocument, type EventDocument } from "@/features/events/api/documents"

/** Confirms removing a required document; the server refuses one that anybody has uploaded or handed in. */
export function DeleteDocumentDialog({
  eventId,
  document,
  onClose,
  onDeleted,
}: {
  eventId: string
  document: EventDocument
  onClose: () => void
  onDeleted: () => void
}) {
  const { t } = useTranslation("documents")
  const remove = useMutation({
    mutationFn: () => deleteEventDocument(eventId, document.id),
    onSuccess: () => {
      notify.success(t("settings.deletedToast"))
      onDeleted()
    },
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !remove.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 p-4 sm:max-w-120 sm:p-6"
        closeButtonDisabled={remove.isPending}
      >
        <DialogHeader>
          <DialogTitle>{t("deleteDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("deleteDialog.description", { name: document.name })}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm">{t("deleteDialog.warning")}</p>
        {remove.isError ? (
          <p
            role="alert"
            className="text-sm text-field-error"
          >
            {remove.error.message}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={remove.isPending}
            onClick={onClose}
          >
            {t("deleteDialog.cancel")}
          </Button>
          <PendingButton
            type="button"
            variant="destructive"
            isPending={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t("deleteDialog.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
