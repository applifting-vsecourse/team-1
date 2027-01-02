import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { WaitlistOffer } from "@/features/event-overview/components/WaitlistRows/hooks/useWaitlistOffers"
import { WaitlistOfferAction } from "@/features/event-overview/components/WaitlistRows/WaitlistOfferAction"
import { WaitlistTermLine } from "@/features/event-overview/components/WaitlistRows/WaitlistTermLine"

/** Several terms of one substitute: each on its own row with the button that belongs to it. */
// Figma (Design system v2): #1520 Náhradníci · více termínů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28473-251493 (360 px: 28473-251721)
export function WaitlistTermRows({
  name,
  terms,
  offers,
  onConfirm,
}: {
  name: string
  terms: ListedApplication["terms"]
  offers: WaitlistOffer[]
  onConfirm: (offer: WaitlistOffer) => void
}) {
  return (
    <ul className="divide-y sm:mr-5">
      {terms.map((term) => {
        const offer = offers.find((candidate) => candidate.term.id === term.id)
        return (
          <li
            key={term.id}
            className="grid gap-x-4 gap-y-2 py-2 first:pt-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <WaitlistTermLine term={term} />
            {offer && (
              <WaitlistOfferAction
                name={name}
                offer={offer}
                onConfirm={onConfirm}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
