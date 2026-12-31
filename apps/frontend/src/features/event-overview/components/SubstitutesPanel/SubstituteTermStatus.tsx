import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { Substitute } from "@/features/event-overview/api/substitutes"

/** The term and the purple waitlist chip, "Náhradník" with the position. */
export function SubstituteTermStatus({ item, range }: { item: Substitute; range: string }) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span>{range}</span>
      <Badge variant="waitlist">
        {t("applications.waitlistedPosition", { position: item.position })}
      </Badge>
    </div>
  )
}
