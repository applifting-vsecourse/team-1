import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { defaultParseSearch } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Button } from "@/components/ui/button"
import type { ApplicationOrigin } from "@/lib/application-detail-link"
import { useEventModules } from "@/lib/event-modules"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor"

const BACK = {
  payments: { to: ROUTES.organizer.eventPayments, label: "payment.backToPayments" },
  overpayments: { to: ROUTES.organizer.eventOverpayments, label: "payment.backToOverpayments" },
  import: { to: ROUTES.organizer.eventPaymentsImport, label: "payment.backToUnmatched" },
  substitutes: { to: ROUTES.organizer.eventApplications, label: "payment.backToSubstitutes" },
  requests: { to: ROUTES.organizer.eventApplications, label: "payment.backToRequests" },
  rooms: { to: ROUTES.organizer.eventRooms, label: "payment.backToRooms" },
  meals: { to: ROUTES.organizer.eventMeals, label: "payment.backToMeals" },
  transport: { to: ROUTES.organizer.eventTransport, label: "payment.backToTransport" },
  applications: { to: ROUTES.organizer.eventApplications, label: "payment.back" },
} as const

/** Who the application is, and its main action: „Zapsat platbu“ once a term is confirmed. */
// Figma (Design system v2): Detail přihlášky · zpět na platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28150-19885 (360 px: node-id=28150-20365)
// Figma (Design system v2): Detail přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationHeader({
  query,
  from,
  listSearch,
  transportId,
}: {
  query: UseQueryResult<PaymentApplication>
  from?: ApplicationOrigin
  listSearch?: string
  transportId?: string
}) {
  const { t } = useTranslation("eventOverview")
  const [isRecording, setIsRecording] = useState(false)
  const application = query.data
  const { payments: hasPayments } = useEventModules(application?.eventId ?? "")
  if (!application) return null
  const hasConfirmedTerm =
    hasPayments && application.terms.some((term) => term.status === "CONFIRMED")
  const back =
    from === "transport" && transportId
      ? {
          to: ROUTES.organizer.eventTransportParticipants,
          label: "payment.backToTransportParticipants" as const,
        }
      : BACK[from ?? "applications"]
  return (
    <div className="flex flex-col gap-3">
      <BackLink
        to={back.to}
        params={{ eventId: application.eventId, transportId }}
        search={listSearch ? defaultParseSearch(listSearch) : undefined}
      >
        {t(back.label)}
      </BackLink>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">
            {application.firstName} {application.lastName}
          </h2>
          <p className="text-muted-foreground">
            {t("payment.applicationCode", { code: application.code })}
          </p>
        </div>
        {hasConfirmedTerm ? (
          <Button
            size="lg"
            className="w-full sm:w-auto"
            onClick={() => setIsRecording(true)}
          >
            {t("payment.record")}
          </Button>
        ) : null}
      </div>
      {isRecording ? (
        <PaymentEditor
          application={application}
          initialType="payment"
          onClose={() => setIsRecording(false)}
        />
      ) : null}
    </div>
  )
}
