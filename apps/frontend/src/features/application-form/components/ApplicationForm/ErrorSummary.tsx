import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function ErrorSummary({ count, onGoToFirst }: { count: number; onGoToFirst: () => void }) {
  const { t } = useTranslation("applicationForm")
  return (
    <div className="flex flex-col items-start gap-2">
      <Alert variant="destructive">
        <TriangleAlert aria-hidden />
        <AlertTitle>{t("form.errorSummary.title", { count })}</AlertTitle>
      </Alert>
      <Button
        type="button"
        variant="ghost"
        onClick={onGoToFirst}
      >
        {t("form.errorSummary.goToFirst")}
      </Button>
    </div>
  )
}
