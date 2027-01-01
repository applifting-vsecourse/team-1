import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LinkRow } from "@/components/molecules/LinkRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"
import type { EventModules } from "@/lib/event-modules"
import { termLine } from "@/lib/term-label"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { ApplicationDocuments } from "@/features/event-overview/components/ApplicationDocuments"
import { OnBehalfLinks } from "@/features/event-overview/components/OnBehalfLinks"
import type { OrganizerMealState } from "@/features/meals/api/meals"
import { OrganizerMealRow } from "@/features/meals/components/OrganizerMealRow/OrganizerMealRow"
import type { ApplicationTransport } from "@/features/transport/api/transport"

/** Meals, health and the participant’s transport and room per term (D-332). */
// Figma (Design system v2): Detail přihlášky · Logistika · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationLogistics({
  eventId,
  applicationId,
  meals,
  isMealsOrigin,
  terms,
  transport,
  modules,
  ...returnSearch
}: ApplicationReturnSearch & {
  eventId: string
  applicationId: string
  meals: UseQueryResult<OrganizerMealState>
  isMealsOrigin?: boolean
  terms?: TermStatusDetail[]
  transport: UseQueryResult<ApplicationTransport>
  modules: EventModules
}) {
  const { t } = useTranslation(["eventOverview", "transport"])
  const termsWithLogistics = terms?.filter((term) => term.status !== "CANCELLED")
  return (
    <PageSection
      id="logistics"
      title={t("detail.sections.logistics")}
    >
      <RowList>
        {modules.documentsLogistics ? (
          <div
            id="meals"
            className="scroll-mt-24"
          >
            <OrganizerMealRow
              key={String(isMealsOrigin)}
              eventId={eventId}
              query={meals}
              isInitiallyOpen={isMealsOrigin}
            />
          </div>
        ) : null}
        {modules.documentsLogistics ? (
          <LinkRow
            title={t("payment.health")}
            link={{
              to: ROUTES.organizer.applicationHealth,
              params: { eventId, applicationId },
              search: returnSearch,
            }}
          />
        ) : null}
        {modules.documentsLogistics ? <ApplicationDocuments applicationId={applicationId} /> : null}
        {termsWithLogistics?.map((term) => {
          const choice = transport.data?.terms.find(({ termId }) => termId === term.termId)
          const selected = choice?.options.find(({ id }) => id === choice.selectedTransportId)
          return (
            <div
              key={term.termId}
              className="flex flex-col gap-2 px-4 py-3 text-sm"
            >
              <h3 className="font-semibold wrap-anywhere">{termLine(term)}</h3>
              <dl className="grid gap-2 wrap-anywhere sm:grid-cols-2">
                <div>
                  <dt className="font-medium">{t("detail.logistics.room")}</dt>
                  <dd className="text-muted-foreground">
                    {term.roomName ?? t("detail.logistics.noRoom")}
                  </dd>
                </div>
                {modules.documentsLogistics && choice && choice.options.length > 0 ? (
                  <div>
                    <dt className="font-medium">{t("detail.logistics.transport")}</dt>
                    <dd className="text-muted-foreground">
                      {selected?.kind === "OWN"
                        ? t("own", { ns: "transport" })
                        : (selected?.name ?? t("detail.logistics.noTransport"))}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
          )
        })}
      </RowList>
      {modules.documentsLogistics && transport.error ? (
        <ErrorState
          title={t("loadFailed", { ns: "transport" })}
          error={transport.error}
          onRetry={() => void transport.refetch()}
        />
      ) : null}
      <OnBehalfLinks
        {...returnSearch}
        eventId={eventId}
        applicationId={applicationId}
        hasTransport={modules.documentsLogistics}
      />
    </PageSection>
  )
}
