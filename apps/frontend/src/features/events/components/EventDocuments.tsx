import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { FileText, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { documentKeys } from "@/lib/queryKeys"

import { eventDocumentsQueryOptions, type EventDocument } from "@/features/events/api/documents"
import { DocumentDialog } from "@/features/events/components/DocumentDialog"
import { DocumentSettingsRow } from "@/features/events/components/DocumentSettingsRow"

/**
 * „Požadované dokumenty“ in the event settings: the documents the applicant prints or uploads.
 * One list for both: a form to print, the online upload, or both on one document (D-394).
 */
// Figma (Design system v2): #62 Nastavení · požadované dokumenty, přidat a upravit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-61714 (360 px: 28437-61783)
// Figma (Design system v2): #63 Nastavení · požadované dokumenty, nahrávání online zapnuto · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-36283 (360 px: 28352-36511)
export function EventDocuments({ eventId }: { eventId: string }) {
  const { t } = useTranslation("documents")
  const client = useQueryClient()
  const { data, isPending, error, refetch } = useQuery(eventDocumentsQueryOptions(eventId))
  // `null` = the dialog adds a document, a document = it edits that one.
  const [editing, setEditing] = useState<EventDocument | null | undefined>(undefined)

  return (
    <SettingsCard
      icon={FileText}
      title={t("settings.title")}
      description={t("settings.description")}
    >
      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title={t("settings.loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {data.length > 0 ? (
            <ul className="divide-y divide-border rounded-lg border border-border-strong">
              {data.map((document) => (
                <DocumentSettingsRow
                  key={document.id}
                  eventId={eventId}
                  document={document}
                  onEdit={() => setEditing(document)}
                />
              ))}
            </ul>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => setEditing(null)}
          >
            <Plus aria-hidden />
            {t("settings.add")}
          </Button>
        </div>
      )}
      {editing !== undefined ? (
        <DocumentDialog
          eventId={eventId}
          document={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined)
            void client.invalidateQueries({ queryKey: documentKeys.event(eventId) })
          }}
        />
      ) : null}
    </SettingsCard>
  )
}
