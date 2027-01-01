import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export function SubmissionAlert({
  message,
  isRateLimited,
  isRegistrationPausedError,
}: {
  message: string
  isRateLimited: boolean | undefined
  isRegistrationPausedError: boolean | undefined
}) {
  const { t } = useTranslation("errors")
  return (
    <Alert
      variant={isRateLimited ? "warning" : "destructive"}
      tabIndex={-1}
    >
      {isRateLimited || isRegistrationPausedError ? <TriangleAlert aria-hidden /> : null}
      {isRegistrationPausedError ? (
        <AlertTitle className="text-field-error">{t("REGISTRATION_PAUSED")}</AlertTitle>
      ) : (
        <AlertDescription>{message}</AlertDescription>
      )}
    </Alert>
  )
}
