import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

/** Stands where the steps would be once every term of the application is archived: no steps, just the state. */
// Figma (Design system): US-149 Archivovaná přihláška · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-15353 (360 px: node-id=24910-15443)
export function ArchivedApplicationCard() {
  const { t } = useTranslation("participant")
  return (
    <Card className="gap-2 p-4">
      <h3 className="text-lg font-semibold tracking-tight">{t("detail.archivedTitle")}</h3>
      <p className="text-sm text-muted-foreground">{t("detail.archivedText")}</p>
    </Card>
  )
}
