import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { RowText } from "@/components/molecules/RowText"
import { Badge } from "@/components/ui/badge"
import { formatDate, formatDateTime } from "@/lib/date"
import type { DocumentState } from "@/lib/documents"

import { DeleteDocumentFileDialog } from "@/features/event-overview/components/DeleteDocumentFileDialog"
import { ReturnDocumentDialog } from "@/features/event-overview/components/ReturnDocumentDialog"

import { DocumentMenu } from "./DocumentMenu"
import { DocumentProgressBadge } from "./DocumentProgressBadge"
import { useDocumentActions } from "./hooks/useDocumentActions"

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
  const actions = useDocumentActions(applicationId, document.id)
  const [isReturning, setReturning] = useState(false)
  const [isDeletingFile, setDeletingFile] = useState(false)
  const { upload } = document

  // Paper cannot be recorded while a file waits for a decision or was accepted.
  const canRecordPaper = upload?.status !== "PENDING_REVIEW" && upload?.status !== "ACCEPTED"
  const canCancelPaper = canRecordPaper && document.paperSubmittedAt !== null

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

  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="min-w-0 flex-1 basis-56">
        <RowText
          title={document.name}
          description={handed ?? due}
        />
        {actions.error ? (
          <span
            role="alert"
            className="block text-sm text-field-error"
          >
            {actions.error}
          </span>
        ) : null}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <DocumentProgressBadge document={document} />
        {document.isOverdue && document.progress !== "RETURNED" ? (
          <Badge variant="critical">{t("organizer.overdue")}</Badge>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        {upload?.status === "PENDING_REVIEW" ? (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
            isPending={actions.isPending}
            aria-label={t("organizer.acceptLabel", { name: document.name })}
            onClick={actions.accept}
          >
            {t("organizer.accept")}
          </PendingButton>
        ) : canRecordPaper && !document.paperSubmittedAt ? (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
            isPending={actions.isPending}
            aria-label={t("organizer.markLabel", { name: document.name })}
            onClick={actions.recordPaper}
          >
            {t("organizer.markPaper")}
          </PendingButton>
        ) : null}
        {upload || canCancelPaper ? (
          <DocumentMenu
            document={document}
            canCancelPaper={canCancelPaper}
            onView={actions.openFile}
            onReturn={() => setReturning(true)}
            onCancelPaper={actions.cancelPaper}
            onDelete={() => setDeletingFile(true)}
          />
        ) : null}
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
