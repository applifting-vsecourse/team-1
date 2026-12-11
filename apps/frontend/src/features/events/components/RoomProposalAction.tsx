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
      className="w-55 max-w-full"
      isPending={isProposing}
      disabled={hasPendingProposal}
      onClick={onRequestProposal}
    >
      {t("roomProposal.start")}
    </PendingButton>
  )
}
