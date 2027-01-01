import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { CalendarDays, MapPin, Receipt, Route, User, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { AnchorNav } from "@/components/molecules/AnchorNav"
import { BrandPageHeader } from "@/components/molecules/BrandPageHeader"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { applicationEditQueryOptions } from "@/features/participant/api/applicationEdit"
import { myApplicationQueryOptions } from "@/features/participant/api/applications"
import { documentsQueryOptions } from "@/features/participant/api/documents"
import { ApplicationEditHistory } from "@/features/participant/components/ApplicationEditHistory/ApplicationEditHistory"
import { ApplicationTodoCard } from "@/features/participant/components/ApplicationTodoCard"
import { ArchivedApplicationCard } from "@/features/participant/components/ArchivedApplicationCard"
import { LogisticsSection } from "@/features/participant/components/LogisticsSection"
import { OnSiteSection } from "@/features/participant/components/OnSiteSection"
import { ParticipantDataSection } from "@/features/participant/components/ParticipantDataSection"
import { PaymentsSection } from "@/features/participant/components/PaymentsSection"
import { PriceSection } from "@/features/participant/components/PriceSection"
import type { RestrictionTask } from "@/features/participant/components/RestrictionTodoRow"
import { SimulatedPaymentsLog } from "@/features/participant/components/SimulatedPaymentsLog"
import { TermsSection } from "@/features/participant/components/TermsSection"
import { isFullyArchived } from "@/features/participant/lib/archived"

type ApplicationDetailProps = {
  applicationId: string
  /** The card leading to the board; a route composes it, as features do not import each other. */
  boardEntry?: ReactNode
  restrictionTasks: Record<"meals" | "health", RestrictionTask>
}

/**
 * One application on one page, in sections with anchors: what is left to do at the top, then
 * Termíny, Platby, Logistika, Na místě and Údaje účastníka. A term is one row, so any number of
 * terms stays a short page.
 */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271; bez dluhu: 28130-14148 / 28130-14662; rozbalené řádky: 28130-15493 / 28130-16023)
export function ApplicationDetail({
  applicationId,
  boardEntry,
  restrictionTasks,
}: ApplicationDetailProps) {
  const { t } = useTranslation("participant")
  const [isSummaryOpen, setIsSummaryOpen] = useState(false)
  const [isSummaryQrOpen, setIsSummaryQrOpen] = useState(false)
  const { data, isPending, error, refetch } = useQuery(myApplicationQueryOptions(applicationId))
  const edit = useQuery({ ...applicationEditQueryOptions(applicationId), enabled: Boolean(data) })
  const documents = useQuery(
    documentsQueryOptions(applicationId, Boolean(data?.modules.documentsLogistics)),
  )

  const back = <BackLink to={ROUTES.participant.applications}>{t("detail.back")}</BackLink>

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <div className="flex flex-col gap-3">
        {back}
        <ErrorState
          title={t("detail.errorTitle")}
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  // Every term archived: nothing is left to arrange, so no to-do, no logistics and no edit button.
  const isArchived = isFullyArchived(data)
  const hasConfirmedTerm = data.terms.some((term) => term.status === "CONFIRMED")
  const sections = [
    { id: "terms", label: t("detail.sections.terms"), icon: CalendarDays, isShown: true },
    {
      id: "payments",
      label: t("detail.sections.payments"),
      icon: Wallet,
      isShown: data.paymentDetails !== null,
    },
    {
      id: "price",
      label: t("detail.sections.price"),
      icon: Receipt,
      isShown: !data.modules.payments && !isArchived,
    },
    {
      id: "logistics",
      label: t("detail.sections.logistics"),
      icon: Route,
      isShown: !isArchived && data.modules.documentsLogistics,
    },
    {
      id: "on-site",
      label: t("detail.sections.onSite"),
      icon: MapPin,
      isShown: hasConfirmedTerm && !isArchived && data.modules.documentsLogistics,
    },
    { id: "participant", label: t("detail.sections.participant"), icon: User, isShown: true },
  ]

  return (
    <div className="flex flex-col gap-8">
      <BrandPageHeader
        back={back}
        title={`${data.firstName} ${data.lastName}`}
        description={t("detail.subtitle", { event: data.eventName, code: data.code })}
      />
      <div className="flex flex-col gap-4">
        {isArchived ? (
          <ArchivedApplicationCard />
        ) : (
          <ApplicationTodoCard
            application={data}
            documents={documents.data}
            restrictionTasks={restrictionTasks}
            onShowPayment={() => {
              setIsSummaryOpen(true)
              setIsSummaryQrOpen(true)
            }}
          />
        )}
        <AnchorNav
          title={t("detail.anchors")}
          links={sections.filter(({ isShown }) => isShown)}
        />
      </div>
      <div className="flex flex-col gap-8">
        <TermsSection application={data} />
        {data.modules.payments ? null : isArchived ? null : <PriceSection application={data} />}
        <PaymentsSection
          application={data}
          isSummaryOpen={isSummaryOpen}
          onSummaryOpenChange={(isOpen) => {
            setIsSummaryOpen(isOpen)
            if (!isOpen) setIsSummaryQrOpen(false)
          }}
          summaryQr={{ open: isSummaryQrOpen, setOpen: setIsSummaryQrOpen }}
        />
        <SimulatedPaymentsLog application={data} />
        {isArchived || !data.modules.documentsLogistics ? null : (
          <LogisticsSection
            application={data}
            documents={documents.data}
          />
        )}
        {hasConfirmedTerm && !isArchived && data.modules.documentsLogistics ? (
          <OnSiteSection application={data} />
        ) : null}
        {data.modules.documentsLogistics ? boardEntry : null}
        <ParticipantDataSection
          application={data}
          phone={edit.data?.phone ?? undefined}
          isEditable={!isArchived}
        />
        {edit.error ? (
          <ErrorState
            title={t("edit.historyLoadFailed")}
            error={edit.error}
            onRetry={() => void edit.refetch()}
          />
        ) : edit.data?.history.length ? (
          <ApplicationEditHistory saved={edit.data} />
        ) : null}
      </div>
    </div>
  )
}
