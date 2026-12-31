import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { RowText } from "@/components/molecules/RowText"
import { Badge } from "@/components/ui/badge"
import { formatDate, formatDateTime } from "@/lib/date"
import { openFileInTab, type DocumentState } from "@/lib/documents"
import { notify } from "@/lib/notify"
import { documentKeys } from "@/lib/queryKeys"

import {
  acceptDocument,
  fetchApplicationDocumentFile,
  setDocumentPaper,
} from "@/features/event-overview/api/documents"
import { DeleteDocumentFileDialog } from "@/features/event-overview/components/DeleteDocumentFileDialog"
import { ReturnDocumentDialog } from "@/features/event-overview/components/ReturnDocumentDialog"

/**
 * One required document in „Logistika“ of an application: its deadline, what was handed in and
 * the organizer's actions — record or cancel paper, open the uploaded file, accept or return it.
 */
// Figma (Design system v2): #62 Detail přihlášky · odevzdáno na papíře · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-64593 (360 px: 28437-65008)
// Figma (Design system v2): #63 Detail přihlášky · dokumenty ke kontrole, dokument přijat · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-38163 (360 px: 28352-38608)
export function ApplicationDocumentRow({
  applicationId,
  document,
}: {
  applicationId: string
  document: DocumentState
}) {
  const { t } = useTranslation("documents")
  const client = useQueryClient()
  const [isPending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isReturning, setReturning] = useState(false)
  const [isDeletingFile, setDeletingFile] = useState(false)
  const { upload } = document

  const run = async (action: () => Promise<unknown>, success: string) => {
    setPending(true)
    setError(null)
    try {
      await action()
      await client.invalidateQueries({
        queryKey: documentKeys.application(applicationId, "organizer"),
      })
      notify.success(success)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setPending(false)
    }
  }

  const due = document.dueDate
    ? t(document.hasForm ? "organizer.dueLineForm" : "organizer.dueLine", {
        date: formatDate(document.dueDate),
      })
    : t(document.hasForm ? "organizer.noDueLineForm" : "organizer.noDueLine")
  const handed = document.paperSubmittedAt
    ? t(document.paperSubmittedBy ? "organizer.paper" : "organizer.paperNoName", {
        date: formatDate(document.paperSubmittedAt),
        who: document.paperSubmittedBy,
      })
    : upload
      ? t("organizer.uploaded", {
          fileName: upload.fileName,
          date: formatDateTime(upload.uploadedAt),
        })
      : null
  const badge =
    document.progress === "HANDED_IN" ? (
      <Badge variant="success">
        {t(
          upload?.status === "ACCEPTED" && !document.paperSubmittedAt
            ? "organizer.accepted"
            : "organizer.handedIn",
        )}
      </Badge>
    ) : document.progress === "PENDING_REVIEW" ? (
      <Badge variant="info">{t("organizer.pending")}</Badge>
    ) : document.progress === "RETURNED" ? (
      <Badge variant="warning">{t("organizer.returned")}</Badge>
    ) : (
      <Badge variant="neutral">
        {t(document.acceptsUpload ? "organizer.notUploaded" : "organizer.notHandedIn")}
      </Badge>
    )

  return (
    <div className="flex flex-col gap-3 px-4 py-3 sm:min-h-14 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
      <span className="min-w-0 flex-1 sm:basis-56">
        <RowText
          title={document.name}
          description={handed ?? due}
        />
        {error ? (
          <span
            role="alert"
            className="block text-sm text-field-error"
          >
            {error}
          </span>
        ) : null}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {badge}
        {document.isOverdue && document.progress !== "RETURNED" ? (
          <Badge variant="critical">{t("organizer.overdue")}</Badge>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center [&>button]:w-full sm:[&>button]:w-auto">
        {upload ? (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
            isPending={false}
            aria-label={t("organizer.viewLabel", { name: document.name })}
            onClick={() =>
              void openFileInTab(() =>
                fetchApplicationDocumentFile(applicationId, document.id),
              ).catch((failure: Error) => setError(failure.message))
            }
          >
            {t("organizer.view")}
          </PendingButton>
        ) : null}
        {upload ? (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
            className="text-field-error"
            isPending={false}
            aria-label={t("organizer.deleteFileLabel", { name: document.name })}
            onClick={() => setDeletingFile(true)}
          >
            {t("organizer.deleteFile")}
          </PendingButton>
        ) : null}
        {upload?.status === "PENDING_REVIEW" ? (
          <>
            <PendingButton
              type="button"
              size="sm"
              variant="outline"
              className="text-field-error"
              isPending={false}
              aria-label={t("organizer.returnLabel", { name: document.name })}
              onClick={() => setReturning(true)}
            >
              {t("organizer.return")}
            </PendingButton>
            <PendingButton
              type="button"
              size="sm"
              isPending={isPending}
              aria-label={t("organizer.acceptLabel", { name: document.name })}
              onClick={() =>
                void run(
                  () => acceptDocument(applicationId, document.id),
                  t("organizer.acceptedToast"),
                )
              }
            >
              {t("organizer.accept")}
            </PendingButton>
          </>
        ) : null}
        {upload?.status === "PENDING_REVIEW" ||
        upload?.status === "ACCEPTED" ? null : document.paperSubmittedAt ? (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
            isPending={isPending}
            aria-label={t("organizer.cancelLabel", { name: document.name })}
            onClick={() =>
              void run(
                () => setDocumentPaper(applicationId, document.id, false),
                t("organizer.cancelToast"),
              )
            }
          >
            {t("organizer.cancelPaper")}
          </PendingButton>
        ) : (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
            isPending={isPending}
            aria-label={t("organizer.markLabel", { name: document.name })}
            onClick={() =>
              void run(
                () => setDocumentPaper(applicationId, document.id, true),
                t("organizer.paperToast"),
              )
            }
          >
            {t("organizer.markPaper")}
          </PendingButton>
        )}
      </div>
      {isDeletingFile ? (
        <DeleteDocumentFileDialog
          applicationId={applicationId}
          documentId={document.id}
          documentName={document.name}
          onClose={() => setDeletingFile(false)}
        />
      ) : null}
      {isReturning ? (
        <ReturnDocumentDialog
          applicationId={applicationId}
          documentId={document.id}
          documentName={document.name}
          onClose={() => setReturning(false)}
        />
      ) : null}
    </div>
  )
}
