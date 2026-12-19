import { useTranslation } from "react-i18next"

import { WarningTooltip } from "@/components/molecules/WarningTooltip"

// Figma (Design system v2): #1205 Nad kapacitu · tooltip · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-122684 (360 px: 28377-126047)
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
      {exceededBy > 0 ? (
        // Above the row's stretched trigger, so the tooltip can be reached.
        <WarningTooltip
          text={t("overCapacity", { count: exceededBy })}
          className="relative z-10"
        />
      ) : null}
    </div>
  )
}
