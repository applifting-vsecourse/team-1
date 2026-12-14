import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"

export function RoomProposalAction({
  isProposing,
  hasPendingProposal,
  onRequestProposal,
}: {
  isProposing: boolean
  hasPendingProposal: boolean
  onRequestProposal: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <PendingButton
      type="button"
      size="lg"
      variant="outline"
      className="px-4 @2xl:min-w-42.5"
      isPending={isProposing}
      disabled={hasPendingProposal}
      onClick={onRequestProposal}
    >
      {t("roomProposal.start")}
    </PendingButton>
  )
}
