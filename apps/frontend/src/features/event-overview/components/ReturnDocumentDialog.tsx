import { useId, useState } from "react"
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { notify } from "@/lib/notify"
import { documentKeys } from "@/lib/queryKeys"

import { returnDocument } from "@/features/event-overview/api/documents"

const MAX_REASON_LENGTH = 1000

/** „Vrátit dokument“: the reason is required; the applicant reads it in the application, never in the e-mail. */
// Figma (Design system v2): #63 Detail přihlášky · Vrátit dokument s důvodem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-58630 (360 px: 28352-59102)
export function ReturnDocumentDialog({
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
  const id = useId()
  const [reason, setReason] = useState("")
  const [isSubmitted, setSubmitted] = useState(false)
  const send = useMutation({
    mutationFn: () => returnDocument(applicationId, documentId, reason.trim()),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: documentKeys.application(applicationId, "organizer"),
      })
      notify.success(t("organizer.returnedToast"))
      onClose()
    },
  })
  const error = isSubmitted && reason.trim() === "" ? t("returnDialog.reasonRequired") : null

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !send.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 p-4 sm:max-w-120 sm:p-6"
        closeButtonDisabled={send.isPending}
      >
        <DialogHeader>
          <DialogTitle>{t("returnDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("returnDialog.description", { name: documentName })}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            setSubmitted(true)
            if (reason.trim() !== "") send.mutate()
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{t("returnDialog.reason")}</Label>
            <Textarea
              id={id}
              value={reason}
              maxLength={MAX_REASON_LENGTH}
              aria-invalid={error !== null}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(event) => setReason(event.target.value)}
            />
            {error ? (
              <p
                id={`${id}-error`}
                role="alert"
                className="text-sm text-field-error"
              >
                {error}
              </p>
            ) : null}
          </div>
          {send.isError ? (
            <p
              role="alert"
              className="text-sm text-field-error"
            >
              {send.error.message}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={send.isPending}
              onClick={onClose}
            >
              {t("returnDialog.cancel")}
            </Button>
            <PendingButton
              type="submit"
              isPending={send.isPending}
            >
              {t("returnDialog.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
