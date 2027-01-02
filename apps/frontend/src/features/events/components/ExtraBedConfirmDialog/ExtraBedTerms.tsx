import { useTranslation } from "react-i18next"

import { termLine, type otherTermOffers } from "@/features/events/lib/room-assignment-terms"

import { ExtraBedTermRow } from "./ExtraBedTermRow"

type Offer = ReturnType<typeof otherTermOffers>[number]

/** This term and the other ones the participant is in, to tick where they get the same room. */
export function ExtraBedTerms({
  term,
  isFullHere,
  offers,
  isOn,
  isMoveOffered,
  onToggle,
}: {
  term: { termId: string; startsOn: string; endsOn: string }
  isFullHere: boolean
  offers: Offer[]
  isOn: (offer: Offer) => boolean
  isMoveOffered: boolean
  onToggle: (termId: string, isChecked: boolean) => void
}) {
  const { t } = useTranslation("events")
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <p className="text-sm font-medium">{t("extraBedDialog.terms")}</p>
      <ul className="flex flex-col gap-3">
        <ExtraBedTermRow
          id={term.termId}
          label={t("extraBedDialog.thisTerm", { term: termLine(term) })}
          kind={isFullHere ? "bed" : "free"}
          isChecked
          isDisabled
          onChange={onToggle}
        />
        {offers.map((offer) => (
          <ExtraBedTermRow
            key={offer.other.termId}
            id={offer.other.termId}
            label={termLine(offer.other)}
            kind={offer.state === "full" ? "bed" : offer.state}
            isChecked={isOn(offer)}
            isDisabled={offer.state === "missing"}
            moveOffer={isMoveOffered ? offer : undefined}
            onChange={onToggle}
          />
        ))}
      </ul>
    </div>
  )
}
