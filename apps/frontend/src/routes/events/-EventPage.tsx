import type { CatalogEventDetail } from "@/features/catalog/api/catalog"
import { CatalogEventApplyBar } from "@/features/catalog/components/CatalogEventApplyBar"
import { CatalogEventDescription } from "@/features/catalog/components/CatalogEventDescription"
import { CatalogEventHeader } from "@/features/catalog/components/CatalogEventHeader"
import { CatalogEventTerms } from "@/features/catalog/components/CatalogEventTerms"
import { canApply } from "@/features/catalog/lib/catalog"

// Figma (Design system v2): Stránka akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20188-6594 (mobile 20188-6692)
// Header 27424-16425, contact 27424-16432 (expanded 27426-16389 / 27426-16419), application card 20188-6620 / 20188-6713, mobile bar 27425-16448.
// Many terms: first eight and „Zobrazit další…“ as in 27413-17449 / 27413-17584 (mobile 27413-17719 / 27413-17826), kept in this card.
// System B (2026-11-27): each term row starts with its date tile (term 27424-16440, Datovka 27719-4271).
// Figma (Design system v2): Stránka akce · kontakt rozbalený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-27854 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-28005
// Figma (Design system v2): Stránka akce · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233281 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233366
export function EventPage({ event }: { event: CatalogEventDetail }) {
  return (
    <article className="flex flex-col gap-6">
      <CatalogEventHeader event={event} />
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
        <CatalogEventDescription event={event} />
        <CatalogEventTerms event={event} />
      </div>
      {canApply(event) ? <CatalogEventApplyBar event={event} /> : null}
    </article>
  )
}
