import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"

import { applicationDocumentsQueryOptions } from "@/features/event-overview/api/documents"
import { ApplicationDocumentRow } from "@/features/event-overview/components/ApplicationDocumentRow/ApplicationDocumentRow"

/** The required documents of the event as rows for the application's „Logistika“ list; nothing when the event asks for none. */
export function ApplicationDocuments({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("documents")
  const query = useQuery(applicationDocumentsQueryOptions(applicationId, true))
  if (query.error) {
    return (
      <div className="p-3">
        <ErrorState
          title={t("organizer.loadFailed")}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  }
  return (
    <>
      {query.data?.map((document) => (
        <ApplicationDocumentRow
          key={document.id}
          applicationId={applicationId}
          document={document}
        />
      ))}
    </>
  )
}
