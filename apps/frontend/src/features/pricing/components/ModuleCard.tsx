import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

import { ParticipantPrice } from "@/features/pricing/components/ParticipantPrice"

type ModuleId = "base" | "payments" | "logistics" | "economics"

// Figma (Design system v2): Modul · Základ / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-33067
// Figma (Design system v2): Modul · Základ / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-36714
export function ModuleCard({ id, price }: { id: ModuleId; price: number }) {
  const { t } = useTranslation("pricing")
  const isBase = id === "base"
  const features = t(`modules.${id}.features`, { returnObjects: true })

  return (
    <Card className="h-full gap-4 p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg/6 font-semibold">{t(`modules.${id}.name`)}</h3>
        {isBase && <Badge variant="neutral">{t("required")}</Badge>}
      </div>
      <ParticipantPrice
        amount={price}
        isAddon={!isBase}
      />
      <p>{t(`modules.${id}.benefit`)}</p>
      <ul className="space-y-2 border-t border-border pt-4 text-sm">
        {features.map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-2"
          >
            <Check
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            {feature}
          </li>
        ))}
      </ul>
    </Card>
  )
}
