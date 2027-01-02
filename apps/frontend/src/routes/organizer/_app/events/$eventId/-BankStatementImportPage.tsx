import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { UploadField } from "@/components/molecules/UploadField"

import { StatementMapping } from "@/features/event-overview/components/StatementMapping/StatementMapping"
import { StatementSummary } from "@/features/event-overview/components/StatementSummary"
import { UnmatchedTransactions } from "@/features/event-overview/components/UnmatchedTransactions/UnmatchedTransactions"
import { useStatementImport } from "@/features/event-overview/hooks/useStatementImport"

// Figma: Nahrání výpisu · záhlaví poznané samo
// Desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67656
// Mobil https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67901
export function BankStatementImportPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation("eventOverview")
  const { upload, select, error, statement, cancel, onAssigned } = useStatementImport(eventId)
  return (
    <section className="flex flex-col gap-6">
      <Seo title={t("bankStatement.title")} />
      <div className="flex flex-col gap-3">
        <BackLink
          to={ROUTES.organizer.eventPayments}
          params={{ eventId }}
        >
          {t("bankStatement.back")}
        </BackLink>
        <div className="flex min-w-0 flex-col gap-2 wrap-anywhere">
          <h2 className="text-2xl font-bold tracking-tight">{t("bankStatement.title")}</h2>
          <p className="text-muted-foreground">{t("bankStatement.description")}</p>
        </div>
      </div>
      {statement && "needsMapping" in statement.data ? (
        <StatementMapping
          preview={statement.data}
          fileName={statement.file.name}
          isPending={upload.isPending}
          error={error}
          onCancel={cancel}
          onProcess={(columns) => upload.mutate({ file: statement.file, columns })}
        />
      ) : (
        <UploadField
          title={t("bankStatement.upload.title")}
          buttonLabel={t(
            upload.isPending ? "bankStatement.upload.sending" : "bankStatement.upload.button",
          )}
          note={t("bankStatement.upload.note")}
          accept=".csv,text/csv,text/plain"
          isDisabled={upload.isPending}
          error={error}
          onSelect={select}
        />
      )}
      {statement && !("needsMapping" in statement.data) && (
        <StatementSummary
          result={statement.data}
          fileName={statement.file.name}
        />
      )}
      <UnmatchedTransactions
        eventId={eventId}
        onAssigned={onAssigned}
      />
    </section>
  )
}
