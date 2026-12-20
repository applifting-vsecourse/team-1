import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

// Figma (Design system v2): Organizace · chyba načtení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-75546 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-75775)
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
      className="max-md:has-[>svg]:grid-cols-[1.5rem_1fr] md:items-center md:has-[>svg]:grid-cols-[1.25rem_1fr_auto] max-md:[&>svg]:size-6"
    >
      <TriangleAlert aria-hidden />
      <div className="flex flex-col gap-1">
        <AlertTitle className="text-field-error">{t("loadFailed")}</AlertTitle>
        <AlertDescription>{t("loadFailedMessage")}</AlertDescription>
      </div>
      <Button
        className="col-start-2 justify-self-center font-medium md:col-start-3"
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
