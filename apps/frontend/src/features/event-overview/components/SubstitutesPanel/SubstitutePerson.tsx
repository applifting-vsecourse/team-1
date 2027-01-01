import { useTranslation } from "react-i18next"

import { formatDate } from "@/lib/date"

import type { Substitute } from "@/features/event-overview/api/substitutes"

export function SubstitutePerson({ item }: { item: Substitute }) {
  const { t } = useTranslation("eventOverview")
  return (
    <p className="text-xs wrap-anywhere text-muted-foreground">
      {formatDate(item.birthDate)} ·{" "}
      {t(item.gender === "FEMALE" ? "applications.female" : "applications.male")} · {item.email}
    </p>
  )
}
