import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { LinkRow } from "@/components/molecules/LinkRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"

import type { MyApplication } from "@/features/participant/api/applications"

/** „Na místě“: what the organizer published for the event itself; today the program of a confirmed term. */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Na místě · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271)
export function OnSiteSection({ application }: { application: MyApplication }) {
  const { t } = useTranslation("participant")
  return (
    <PageSection
      id="on-site"
      title={t("detail.sections.onSite")}
    >
      <RowList>
        <LinkRow
          title={t("detail.program")}
          link={{
            to: ROUTES.participant.applicationProgram,
            params: { applicationId: application.id },
          }}
        />
      </RowList>
    </PageSection>
  )
}
