import { Link } from "@tanstack/react-router"
import { BedDouble } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatDateRange } from "@/lib/date"

import type { SubstituteProposal } from "@/features/event-overview/api/substitutes"

/** The proposals of one term with the way to its substitutes. */
export function FreedBedTermBanner({
  eventId,
  proposals,
}: {
  eventId: string
  proposals: SubstituteProposal[]
}) {
  const { t } = useTranslation("eventOverview")
  const [first] = proposals
  const range = formatDateRange(first!.startsOn, first!.endsOn, { shouldShowYear: true })
  return (
    <Alert className="border-status-info bg-status-info-bg">
      <BedDouble aria-hidden="true" />
      <AlertTitle className="line-clamp-none">{t("freedBeds.title", { range })}</AlertTitle>
      <AlertDescription>
        <ul className="flex flex-col gap-1">
          {proposals.map(({ group, substitute }) => (
            <li key={substitute.applicationId}>
              {t(
                substitute.gender === "FEMALE"
                  ? "freedBeds.proposalFemale"
                  : "freedBeds.proposalMale",
                {
                  name: `${substitute.firstName} ${substitute.lastName}`,
                  bed: t(`freedBeds.bed${group}`),
                },
              )}
            </li>
          ))}
        </ul>
        <Button
          asChild
          size="lg"
          className="mt-3 w-full md:w-auto"
        >
          <Link
            to={ROUTES.organizer.eventApplications}
            params={{ eventId }}
            search={{ status: "WAITLISTED", term: first!.termId }}
          >
            {t("freedBeds.confirm")}
          </Link>
        </Button>
      </AlertDescription>
    </Alert>
  )
}
