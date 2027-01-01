import { useTranslation } from "react-i18next"

import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"

// Figma (Design system v2): Nad kapacitu · tooltip · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-122684 (360 px: 28377-126047)
export function TransportCapacity({
  capacity,
  exceededBy,
}: {
  capacity: number
  exceededBy: number
}) {
  const { t } = useTranslation("transport")
  return (
    // Indented on a phone to line up under the name, past the date tile.
    <div className="col-span-full flex items-center gap-1 max-lg:ml-12 max-lg:pl-3 lg:col-span-1 lg:col-start-2 lg:row-start-1">
      <p className="text-sm font-medium">{t("capacityValue", { count: capacity })}</p>
      {/* Held also while the riders fit, so the column beside it wraps the same in both states. */}
      <span className="flex w-8 shrink-0">
        <OverCapacityTooltip excess={exceededBy} />
      </span>
    </div>
  )
}
