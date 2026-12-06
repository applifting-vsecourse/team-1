import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { LinkRow } from "@/components/molecules/LinkRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"

import { OnBehalfLinks } from "@/features/event-overview/components/OnBehalfLinks"
import type { OrganizerMeals } from "@/features/meals/api/meals"
import { OrganizerMealRow } from "@/features/meals/components/OrganizerMealDetails"

/** Meals and health of the application, and the event tabs where the rooms and the transport are arranged. */
// Figma (Design system v2): Detail přihlášky · Logistika · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationLogistics({
  eventId,
  applicationId,
  meals,
}: {
  eventId: string
  applicationId: string
  meals: UseQueryResult<OrganizerMeals>
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <PageSection
      id="logistics"
      title={t("detail.sections.logistics")}
    >
      <RowList>
        <OrganizerMealRow
          eventId={eventId}
          query={meals}
        />
        <LinkRow
          title={t("payment.health")}
          link={{
            to: ROUTES.organizer.applicationHealth,
            params: { eventId, applicationId },
          }}
        />
        <LinkRow
          title={t("detail.logistics.accommodation")}
          link={{ to: ROUTES.organizer.eventRooms, params: { eventId } }}
        />
        <LinkRow
          title={t("detail.logistics.transport")}
          link={{ to: ROUTES.organizer.eventTransport, params: { eventId } }}
        />
      </RowList>
      <OnBehalfLinks
        eventId={eventId}
        applicationId={applicationId}
      />
    </PageSection>
  )
}
