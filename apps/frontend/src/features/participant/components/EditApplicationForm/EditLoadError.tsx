import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function EditLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("participant")
  return (
    <Alert variant="destructive">
      <AlertTitle>{t("edit.loadError")}</AlertTitle>
      <AlertDescription>
        <Button
          variant="outline"
          onClick={onRetry}
        >
          {t("edit.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
