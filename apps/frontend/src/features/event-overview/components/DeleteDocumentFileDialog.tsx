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
import { notify } from "@/lib/notify"
import { documentKeys } from "@/lib/queryKeys"

import { deleteApplicationDocumentFile } from "@/features/event-overview/api/documents"

/** Confirms deleting an uploaded file: it cannot be brought back and the document becomes outstanding again. */
export function DeleteDocumentFileDialog({
  applicationId,
  documentId,
  documentName,
  onClose,
}: {
  applicationId: string
  documentId: string
  documentName: string
  onClose: () => void
}) {
  const { t } = useTranslation("documents")
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteApplicationDocumentFile(applicationId, documentId),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: documentKeys.application(applicationId, "organizer"),
      })
      notify.success(t("organizer.deleteFileToast"))
      onClose()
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
          <DialogTitle>{t("deleteFileDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("deleteFileDialog.description", { name: documentName })}
          </DialogDescription>
        </DialogHeader>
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
            {t("deleteFileDialog.cancel")}
          </Button>
          <PendingButton
            type="button"
            variant="destructive"
            isPending={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t("deleteFileDialog.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
