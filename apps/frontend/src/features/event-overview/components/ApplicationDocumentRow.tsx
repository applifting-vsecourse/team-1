import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { RowText } from "@/components/molecules/RowText"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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

  // Paper cannot be recorded while a file waits for a decision or was accepted.
  const canRecordPaper = upload?.status !== "PENDING_REVIEW" && upload?.status !== "ACCEPTED"
  const hasMenu = upload !== null || (canRecordPaper && document.paperSubmittedAt !== null)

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
    <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="min-w-0 flex-1 basis-56">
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
      <div className="flex items-center gap-2">
        {upload?.status === "PENDING_REVIEW" ? (
          <PendingButton
            type="button"
            size="sm"
            variant="outline"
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
        ) : canRecordPaper && !document.paperSubmittedAt ? (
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
        ) : null}
        {hasMenu ? (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("organizer.actionsLabel", { name: document.name })}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 [&_[role=menuitem]]:min-h-10"
            >
              {upload ? (
                <DropdownMenuItem
                  onSelect={() =>
                    void openFileInTab(() =>
                      fetchApplicationDocumentFile(applicationId, document.id),
                    ).catch((failure: Error) => setError(failure.message))
                  }
                >
                  {t("organizer.view")}
                </DropdownMenuItem>
              ) : null}
              {upload?.status === "PENDING_REVIEW" ? (
                <DropdownMenuItem onSelect={() => setReturning(true)}>
                  {t("organizer.return")}
                </DropdownMenuItem>
              ) : null}
              {canRecordPaper && document.paperSubmittedAt ? (
                <DropdownMenuItem
                  onSelect={() =>
                    void run(
                      () => setDocumentPaper(applicationId, document.id, false),
                      t("organizer.cancelToast"),
                    )
                  }
                >
                  {t("organizer.cancelPaper")}
                </DropdownMenuItem>
              ) : null}
              {upload ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setDeletingFile(true)}
                  >
                    {t("organizer.deleteFile")}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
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
