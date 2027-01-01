import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { openFileInTab } from "@/lib/documents"
import { notify } from "@/lib/notify"
import { documentKeys } from "@/lib/queryKeys"

import {
  acceptDocument,
  fetchApplicationDocumentFile,
  setDocumentPaper,
} from "@/features/event-overview/api/documents"

/** What the organizer does with a handed-in document right from its row, and the last error. */
export function useDocumentActions(applicationId: string, documentId: string) {
  const { t } = useTranslation("documents")
  const client = useQueryClient()
  const [isPending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  return {
    isPending,
    error,
    accept: () =>
      void run(() => acceptDocument(applicationId, documentId), t("organizer.acceptedToast")),
    recordPaper: () =>
      void run(() => setDocumentPaper(applicationId, documentId, true), t("organizer.paperToast")),
    cancelPaper: () =>
      void run(
        () => setDocumentPaper(applicationId, documentId, false),
        t("organizer.cancelToast"),
      ),
    openFile: () =>
      void openFileInTab(() => fetchApplicationDocumentFile(applicationId, documentId)).catch(
        (failure: Error) => setError(failure.message),
      ),
  }
}
