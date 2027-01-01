import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Badge } from "@/components/ui/badge"
import { formatDate } from "@/lib/date"
import { DOCUMENT_ACCEPT, MAX_DOCUMENT_BYTES, saveFile, type DocumentState } from "@/lib/documents"
import { notify } from "@/lib/notify"

import { fetchDocumentForm, uploadDocument } from "@/features/participant/api/documents"
import { TodoRow } from "@/features/participant/components/TodoRow"
import { useDocumentAction } from "@/features/participant/hooks/useDocumentAction"
import type { DocumentTask } from "@/features/participant/lib/document-tasks"

/**
 * One document still to arrange in „Co zbývá zařídit“: send a file in (again after a return) or
 * download the form to print. The file goes straight from the picker to the server.
 */
// Figma (Design system v2): #63 Moje přihláška · dokument k nahrání a vrácený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-5652 (360 px: 28352-6032; nahrává se a chyba velikosti: 28352-29125 / 28352-29441)
// Figma (Design system v2): #62 Moje přihláška · formulář ke stažení a odevzdáno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-63877 (360 px: 28437-64239)
export function DocumentTodoRow({
  applicationId,
  document,
  task,
  variant,
}: {
  applicationId: string
  document: DocumentState
  task: DocumentTask
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("documents")
  const picker = useRef<HTMLInputElement>(null)
  const action = useDocumentAction(applicationId)
  const date = document.dueDate ? formatDate(document.dueDate) : null
  const isUpload = task !== "FORM"
  const hint = isUpload
    ? date
      ? t("participant.dueUpload", { date })
      : t("participant.upload")
    : date
      ? t("participant.dueForm", { date })
      : t("participant.form")
  const reason = document.upload?.returnReason

  const download = () =>
    void action.run(async () => saveFile(await fetchDocumentForm(applicationId, document.id)))
  const pick = (file: File) => {
    if (file.size > MAX_DOCUMENT_BYTES) {
      action.setError(t("participant.tooLarge"))
      return
    }
    void action.run(
      () => uploadDocument(applicationId, document.id, file),
      () => notify.success(t("participant.uploadedToast")),
    )
  }
  const formButton = (buttonVariant: "default" | "outline") => (
    <PendingButton
      type="button"
      size="sm"
      variant={buttonVariant}
      isPending={action.isPending && !isUpload}
      aria-label={t("participant.downloadLabel", { name: document.name })}
      onClick={download}
    >
      {t("participant.download")}
    </PendingButton>
  )

  return (
    <TodoRow
      title={document.name}
      description={
        <>
          {task === "REUPLOAD" && reason ? t("participant.returnedReason", { reason }) : hint}
          {action.isPending && isUpload ? (
            <span className="block">{t("participant.uploading")}</span>
          ) : null}
          {action.error ? (
            <span
              role="alert"
              className="block text-field-error"
            >
              {action.error}
            </span>
          ) : null}
        </>
      }
      action={
        isUpload ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {task === "REUPLOAD" ? (
              <Badge variant="warning">{t("participant.returned")}</Badge>
            ) : null}
            {document.hasForm ? formButton("outline") : null}
            <input
              ref={picker}
              type="file"
              accept={DOCUMENT_ACCEPT}
              className="hidden"
              tabIndex={-1}
              data-testid={`document-input-${document.id}`}
              onChange={(event) => {
                const file = event.target.files?.[0]
                // The same file may be chosen again after an error.
                event.target.value = ""
                if (file) pick(file)
              }}
            />
            <PendingButton
              type="button"
              size="sm"
              variant={variant}
              isPending={action.isPending}
              aria-label={t(
                task === "REUPLOAD" ? "participant.reuploadLabel" : "participant.uploadLabel",
                {
                  name: document.name,
                },
              )}
              onClick={() => picker.current?.click()}
            >
              {t(task === "REUPLOAD" ? "participant.reupload" : "participant.uploadButton")}
            </PendingButton>
          </div>
        ) : (
          formButton(variant)
        )
      }
    />
  )
}
