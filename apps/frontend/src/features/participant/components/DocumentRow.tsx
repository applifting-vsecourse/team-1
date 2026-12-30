import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { RowText } from "@/components/molecules/RowText"
import { Badge } from "@/components/ui/badge"
import { formatDate } from "@/lib/date"
import { openFileInTab, type DocumentState } from "@/lib/documents"
import { notify } from "@/lib/notify"

import {
  fetchUploadedDocument,
  removeDocument,
  uploadDocument,
} from "@/features/participant/api/documents"
import { DocumentReplaceButton } from "@/features/participant/components/DocumentReplaceButton"
import { useDocumentAction } from "@/features/participant/hooks/useDocumentAction"

/**
 * A document in „Logistika“: what the applicant handed in. Paper the organizer recorded reads
 * „Odevzdáno“; a file shows its name, when it was sent and where it stands, with „Zobrazit“ and,
 * while it waits for the organizer, „Nahradit“ and „Smazat“ (D-394).
 */
// Figma (Design system v2): #63 Moje přihláška · nahráno, čeká na kontrolu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-29727 (360 px: 28352-30099)
// Figma (Design system v2): #62 Moje přihláška · formulář ke stažení a odevzdáno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-63877 (360 px: 28437-64239)
export function DocumentRow({
  applicationId,
  document,
}: {
  applicationId: string
  document: DocumentState
}) {
  const { t } = useTranslation("documents")
  const action = useDocumentAction(applicationId)
  const { upload } = document
  const isPaperOnly = document.progress === "HANDED_IN" && !upload
  const description = upload
    ? t("participant.uploaded", { fileName: upload.fileName, date: formatDate(upload.uploadedAt) })
    : document.paperSubmittedAt
      ? t("participant.paper", { date: formatDate(document.paperSubmittedAt) })
      : document.dueDate
        ? t("participant.dueOnly", { date: formatDate(document.dueDate) })
        : t("participant.notYet")
  const badge =
    upload?.status === "ACCEPTED" ? (
      <Badge variant="success">{t("participant.accepted")}</Badge>
    ) : upload?.status === "PENDING_REVIEW" ? (
      <Badge variant="info">{t("participant.pending")}</Badge>
    ) : upload?.status === "RETURNED" && document.paperSubmittedAt === null ? (
      <Badge variant="warning">{t("participant.returned")}</Badge>
    ) : isPaperOnly || document.paperSubmittedAt ? (
      <Badge variant="success">{t("participant.handedIn")}</Badge>
    ) : (
      <Badge variant="neutral">{t("participant.remaining")}</Badge>
    )

  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
      <span className="min-w-0 flex-1 basis-48">
        <RowText
          title={document.name}
          description={description}
        />
        {action.error ? (
          <span
            role="alert"
            className="block text-sm text-field-error"
          >
            {action.error}
          </span>
        ) : null}
      </span>
      {badge}
      {upload ? (
        <div className="flex flex-wrap items-center gap-2">
          <PendingButton
            type="button"
            size="sm"
            variant="ghost"
            isPending={false}
            aria-label={t("participant.viewLabel", { name: document.name })}
            onClick={() =>
              void openFileInTab(() => fetchUploadedDocument(applicationId, document.id)).catch(
                (failure: Error) => action.setError(failure.message),
              )
            }
          >
            {t("participant.view")}
          </PendingButton>
          {document.canRemove ? (
            <>
              <DocumentReplaceButton
                label={t("participant.replaceLabel", { name: document.name })}
                isPending={action.isPending}
                onError={action.setError}
                onSelect={(file) =>
                  void action.run(
                    () => uploadDocument(applicationId, document.id, file),
                    () => notify.success(t("participant.uploadedToast")),
                  )
                }
              />
              <PendingButton
                type="button"
                size="sm"
                variant="outline"
                className="text-field-error"
                isPending={action.isPending}
                aria-label={t("participant.removeLabel", { name: document.name })}
                onClick={() =>
                  void action.run(
                    () => removeDocument(applicationId, document.id),
                    () => notify.success(t("participant.removedToast")),
                  )
                }
              >
                {t("participant.remove")}
              </PendingButton>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
