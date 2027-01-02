import { useTranslation } from "react-i18next"

import { termLine } from "@/lib/term-label"

import type { ListedApplication } from "@/features/event-overview/api/applications"

export function WaitlistTermLine({ term }: { term: ListedApplication["terms"][number] }) {
  const { t } = useTranslation("eventOverview")
  return (
    <p className="min-w-0 text-sm text-muted-foreground">
      {termLine(term)}
      {term.waitlistPosition === null
        ? ""
        : ` · ${t("applications.waitlistedPosition", { position: term.waitlistPosition })}`}
    </p>
  )
}
