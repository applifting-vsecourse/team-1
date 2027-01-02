import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { termLine } from "@/lib/term-label"

import type { WaitlistOffer } from "@/features/event-overview/components/WaitlistRows/hooks/useWaitlistOffers"

const freeBedKind = ({ list, substitute }: WaitlistOffer) =>
  list.roomMode === "SHARED" ? "Shared" : substitute.gender === "FEMALE" ? "Female" : "Male"

/** The free beds of one term and the button that takes one of them. */
export function WaitlistOfferAction({
  name,
  offer,
  onConfirm,
}: {
  name: string
  offer: WaitlistOffer
  onConfirm: (offer: WaitlistOffer) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
      <Badge variant="success">
        {t(`substitutes.free${freeBedKind(offer)}`, {
          count: offer.list.freeBeds[offer.substitute.gender],
        })}
      </Badge>
      <Button
        variant="outline"
        size="lg"
        className="relative"
        aria-label={`${t("substitutes.confirm")}: ${name} · ${termLine(offer.term)}`}
        onClick={() => onConfirm(offer)}
      >
        {t("substitutes.confirm")}
      </Button>
    </div>
  )
}
