import { useTranslation } from "react-i18next"

import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyOccupancyCard } from "@/features/events/components/NightlyView/NightlyOccupancyCard"

// Figma (Design system v2): Po nocích · jen změny v pokoji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-52442
// Pokoj rozbalený na všechny noci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-55918
// Dlouhý termín · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-56776
export function NightlyOccupancyCards({ rooms, nights, beds }: NightlyOccupancy) {
  const { t } = useTranslation("events")

  return (
    <div className="divide-y rounded-lg border border-border-strong bg-card md:hidden print:hidden">
      <div
        aria-hidden
        className="flex justify-between gap-2 px-3 py-2 text-sm font-semibold"
      >
        <span>{t("nightlyOccupancy.nights")}</span>
        <span>{t("nightlyOccupancy.counts")}</span>
      </div>
      {rooms.map(({ id, ...room }) => (
        <NightlyOccupancyCard
          key={id}
          {...room}
        />
      ))}
      <NightlyOccupancyCard
        name={t("nightlyOccupancy.occupied")}
        beds={beds}
        nights={nights.map(({ startsOn, occupied }) => ({ startsOn, occupied, changes: [] }))}
      />
    </div>
  )
}
