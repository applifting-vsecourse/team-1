import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

// Figma (Design system v2): Spoje · kapacita · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-36101 (360 px: 28020-37055)
export function TransportCapacity({
  capacity,
  exceededBy,
}: {
  capacity: number
  exceededBy: number
}) {
  const { t } = useTranslation("transport")
  return (
    <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 lg:col-span-1 lg:col-start-2 lg:row-start-1">
      <p className="text-sm font-medium">{t("capacityValue", { count: capacity })}</p>
      {exceededBy > 0 ? (
        <Badge variant="warning">
          <TriangleAlert aria-hidden />
          {t("exceededBy", { count: exceededBy })}
        </Badge>
      ) : null}
    </div>
  )
}
