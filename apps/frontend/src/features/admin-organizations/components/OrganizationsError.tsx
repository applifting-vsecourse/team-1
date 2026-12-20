import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function OrganizationsError({
  onRetry,
  isRetrying,
}: {
  onRetry: () => void
  isRetrying: boolean
}) {
  const { t } = useTranslation("adminOrganizations")

  return (
    <Alert
      variant="destructive"
      className="rounded-xl md:grid-cols-[1.25rem_1fr_auto] md:items-center md:has-[>svg]:grid-cols-[1.25rem_1fr_auto]"
    >
      <TriangleAlert aria-hidden />
      <div className="flex flex-col gap-1">
        <AlertTitle className="text-field-error">{t("loadFailed")}</AlertTitle>
        <AlertDescription>{t("loadFailedMessage")}</AlertDescription>
      </div>
      <Button
        className="col-start-2 justify-self-center md:col-start-3"
        type="button"
        variant="ghost"
        disabled={isRetrying}
        onClick={onRetry}
      >
        {t("state.retry", { ns: "common" })}
      </Button>
    </Alert>
  )
}
