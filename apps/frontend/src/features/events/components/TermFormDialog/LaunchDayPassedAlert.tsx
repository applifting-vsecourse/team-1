import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"

/** The launch step went away together with the chosen day, so its own error cannot say it. */
export function LaunchDayPassedAlert() {
  const { t } = useTranslation("events")
  return (
    <Alert variant="warning">
      <TriangleAlert />
      <AlertDescription>{t("terms.form.launchDayPassedUnused")}</AlertDescription>
    </Alert>
  )
}
