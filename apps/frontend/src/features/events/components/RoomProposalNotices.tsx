import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export function RoomProposalNotices({
  isProposing,
  hasProposalError,
  hasOnlyIndividual,
}: {
  isProposing: boolean
  hasProposalError: boolean
  hasOnlyIndividual: boolean
}) {
  const { t } = useTranslation("events")
  return isProposing || hasProposalError || hasOnlyIndividual ? (
    <div className="flex flex-col gap-4">
      {isProposing ? (
        <Alert>
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("roomProposal.creatingTitle")}</AlertTitle>
          <AlertDescription>{t("roomProposal.creatingDescription")}</AlertDescription>
        </Alert>
      ) : null}
      {hasProposalError ? (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("roomProposal.failedTitle")}</AlertTitle>
          <AlertDescription>{t("roomProposal.failedDescription")}</AlertDescription>
        </Alert>
      ) : null}
      {hasOnlyIndividual ? (
        <Alert>
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("roomProposal.nobodyTitle")}</AlertTitle>
          <AlertDescription>{t("roomProposal.nobodyDescription")}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  ) : null
}
