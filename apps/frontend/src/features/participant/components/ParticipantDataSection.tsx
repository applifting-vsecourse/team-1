import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import { RowText } from "@/components/molecules/RowText"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/date"

import type { MyApplication } from "@/features/participant/api/applications"
import { OrganizationContact } from "@/features/participant/components/OrganizationContact"

/** „Údaje účastníka“: who the application is for, with the way to edit it, and the organization's contact. */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Údaje účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271)
export function ParticipantDataSection({
  application,
  phone,
  isEditable,
}: {
  application: MyApplication
  phone: string | undefined
  /** Off once every term is archived: nothing is left to change. */
  isEditable: boolean
}) {
  const { t } = useTranslation("participant")
  const gender = application.gender
    ? t(application.gender === "MALE" ? "detail.male" : "detail.female")
    : null
  const details = [
    application.birthDate ? formatDate(application.birthDate) : null,
    gender,
    phone,
  ].filter(Boolean)

  return (
    <PageSection
      id="participant"
      title={t("detail.sections.participant")}
    >
      <RowList>
        <div className="flex flex-col gap-2 px-4 py-3 sm:min-h-14 sm:flex-row sm:items-center sm:gap-4 sm:py-2">
          <span className="min-w-0 flex-1">
            <RowText
              title={`${application.firstName} ${application.lastName}`}
              description={details.join(" · ")}
            />
          </span>
          {isEditable ? (
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
            >
              <Link
                to={ROUTES.participant.editApplication}
                params={{ applicationId: application.id }}
              >
                {t("edit.open")}
              </Link>
            </Button>
          ) : null}
        </div>
        <OrganizationContact contact={application.organizationContact} />
      </RowList>
    </PageSection>
  )
}
