import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { SectionHeader } from "@/components/molecules/SectionHeader"

import { HealthAccessPages } from "@/features/event-overview/components/HealthAccessPages"
import { useHealthAccessPages } from "@/features/event-overview/hooks/useHealthAccessPages"

/**
 * Who viewed, printed, exported, entered or changed the health and meal restrictions of one application,
 * newest first. The record says what was done, never the data.
 */
// Figma (Design system v2): Přístupy ke zdravotním údajům · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28460-65850 (360 px: node-id=28460-66522; empty: node-id=28461-65581, 360 px: node-id=28461-65839)
export function HealthAccessLog({
  applicationId,
  subtitle,
}: {
  applicationId: string
  /** Whose records these are; shown only while the records themselves may be. */
  subtitle?: ReactNode
}) {
  const { t } = useTranslation("eventOverview")
  const pages = useHealthAccessPages(applicationId)
  // A retry after an error has no data of its own, so the page left behind returns as a placeholder.
  const isRetry = pages.isPlaceholderData && pages.errorUpdateCount > 0
  const isAllowed = Boolean(pages.data) && !pages.error && !isRetry

  return (
    <>
      <SectionHeader
        title={t("healthAccess.title")}
        description={isAllowed ? subtitle : undefined}
      />
      <HealthAccessPages
        {...pages}
        isRetry={isRetry}
      />
    </>
  )
}
