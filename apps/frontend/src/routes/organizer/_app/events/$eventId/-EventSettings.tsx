import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { CARD_GRID_WIDE, CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { isForbidden } from "@/lib/api-client"

import { eventQueryOptions } from "@/features/events/api/events"
import { CancellationStartForm } from "@/features/events/components/CancellationStartForm"
import { DeleteEventSection } from "@/features/events/components/DeleteEventSection"
import { EvaluationModeCard } from "@/features/events/components/EvaluationModeCard/EvaluationModeCard"
import { EventDocuments } from "@/features/events/components/EventDocuments"
import { EventFeeCard } from "@/features/events/components/EventFeeCard/EventFeeCard"
import { EventModulesCard } from "@/features/events/components/EventModulesCard"
import { PaymentPeriodForm } from "@/features/events/components/PaymentPeriodForm"
import { PaymentReminderForm } from "@/features/events/components/PaymentReminderForm/PaymentReminderForm"
import { PublicPageForm } from "@/features/events/components/PublicPageForm/PublicPageForm"
import { RegistrationSettings } from "@/features/events/components/RegistrationSettings"
import { useDropDeniedData } from "@/features/events/hooks/useDropDeniedData"

/**
 * Settings of an event under the event header: the evaluation mode,
 * editable until the first application arrives and shown locked with the reason afterwards,
 * and the public page content.
 */
// Figma v2: US-101 evaluation settings before opening, desktop and mobile · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15741-4669 (mobile 15741-4746)
// Locked mode · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15741-4923 (mobile 15741-5004); after opening 19335-29698
// Figma: Obecné · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28420-105825 (mobile 28421-53595)
// Přihlášky 28420-106193 (mobile 28421-53887), Platby 28420-106561 (mobile 28421-54206), Veřejné údaje 28420-106929 (mobile 28421-54542)
export function EventSettings({
  eventId,
  shouldOpenRegistrationEditor = false,
  shouldShowApplications = false,
}: {
  eventId: string
  shouldOpenRegistrationEditor?: boolean
  shouldShowApplications?: boolean
}) {
  const { t } = useTranslation("events")
  const { data: event, isPending, error, refetch } = useQuery(eventQueryOptions(eventId))
  useDropDeniedData(eventQueryOptions(eventId).queryKey, error)

  const [section, setSection] = useState(
    shouldOpenRegistrationEditor || shouldShowApplications ? "applications" : "general",
  )
  if (isPending) return <LoadingState />
  const errorState = error && (
    <ErrorState
      title={t("overview.errorTitle")}
      error={error}
      onRetry={() => void refetch()}
    />
  )
  // A failed reload keeps the forms mounted, so what was typed into them is not lost.
  if (!event || isForbidden(error)) return errorState

  const active = section === "payments" && !event.modules.payments ? "general" : section
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        isTitleHidden
        title={t("settings.title")}
      />
      {errorState}
      <Tabs
        value={active}
        onValueChange={setSection}
        className="gap-6"
      >
        <TabsList
          aria-label={t("settings.title")}
          className="grid w-full grid-cols-2 p-0 sm:flex sm:w-fit"
        >
          <TabsTrigger value="general">{t("settings.general")}</TabsTrigger>
          <TabsTrigger value="applications">{t("settings.applications")}</TabsTrigger>
          {event.modules.payments ? (
            <TabsTrigger value="payments">{t("settings.payments")}</TabsTrigger>
          ) : null}
          <TabsTrigger value="public">{t("settings.public")}</TabsTrigger>
        </TabsList>
        <TabsContent
          forceMount
          hidden={active !== "general"}
          value="general"
          className="data-[state=inactive]:hidden"
        >
          <CardGrid>
            <div className={CARD_GRID_WIDE}>
              <EventModulesCard
                key={event.id + JSON.stringify(event.modules)}
                event={event}
              />
            </div>
            <div className={CARD_GRID_WIDE}>
              <EventFeeCard
                eventId={event.id}
                organizationId={event.organizationId}
              />
            </div>
            {event.modules.documentsLogistics ? (
              <div className={CARD_GRID_WIDE}>
                <EventDocuments eventId={event.id} />
              </div>
            ) : null}
            <div className={CARD_GRID_WIDE}>
              <DeleteEventSection event={event} />
            </div>
          </CardGrid>
        </TabsContent>
        <TabsContent
          forceMount
          hidden={active !== "applications"}
          value="applications"
          className="flex flex-col gap-6 data-[state=inactive]:hidden"
        >
          <RegistrationSettings
            event={event}
            shouldStartInEditor={shouldOpenRegistrationEditor}
          />
          <CardGrid>
            <EvaluationModeCard event={event} />
            <div className="flex flex-col gap-6">
              <CancellationStartForm
                key={event.id}
                event={event}
              />
            </div>
          </CardGrid>
        </TabsContent>
        {event.modules.payments ? (
          <TabsContent
            forceMount
            hidden={active !== "payments"}
            value="payments"
            className="data-[state=inactive]:hidden"
          >
            <CardGrid>
              <PaymentPeriodForm
                key={event.id}
                event={event}
              />
              <PaymentReminderForm
                key={event.id}
                event={event}
              />
            </CardGrid>
          </TabsContent>
        ) : null}
        <TabsContent
          forceMount
          hidden={active !== "public"}
          value="public"
          className="data-[state=inactive]:hidden"
        >
          <CardGrid>
            <div className={CARD_GRID_WIDE}>
              <PublicPageForm event={event} />
            </div>
          </CardGrid>
        </TabsContent>
      </Tabs>
    </div>
  )
}
