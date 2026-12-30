import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { LinkRow } from "@/components/molecules/LinkRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import type { DocumentState } from "@/lib/documents"

import type { MyApplication } from "@/features/participant/api/applications"
import { DocumentRow } from "@/features/participant/components/DocumentRow"
import { isDocumentListed } from "@/features/participant/lib/document-tasks"

/**
 * „Logistika“: meals and health restrictions, entered once for the whole application. A row says
 * „Zbývá“ until the applicant has filled it in. Transport is chosen per term, in the opened term
 * row and in the to-do card.
 */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Logistika · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271)
export function LogisticsSection({
  application,
  documents = [],
}: {
  application: MyApplication
  documents?: DocumentState[]
}) {
  const { t } = useTranslation("participant")
  const applicationId = application.id
  const status = (isDone: boolean) =>
    t(isDone ? "detail.logistics.filled" : "detail.logistics.remaining")

  return (
    <PageSection
      id="logistics"
      title={t("detail.sections.logistics")}
    >
      <RowList>
        {/* The meals can be changed until the last term that is not cancelled is over (D-192). */}
        {application.mealsEditable ? (
          <LinkRow
            title={t("detail.meals")}
            description={status(application.mealsDecided)}
            link={{ to: ROUTES.participant.applicationMeals, params: { applicationId } }}
          />
        ) : null}
        <LinkRow
          title={t("detail.health")}
          description={status(application.healthDecided)}
          link={{ to: ROUTES.participant.applicationHealth, params: { applicationId } }}
        />
        {documents.filter(isDocumentListed).map((document) => (
          <DocumentRow
            key={document.id}
            applicationId={applicationId}
            document={document}
          />
        ))}
      </RowList>
    </PageSection>
  )
}
