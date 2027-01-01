import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function CostsLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation(["economics", "common"])
  return (
    <div className="flex flex-col items-start gap-3">
      <Alert
        variant="destructive"
        className="border-border-strong"
      >
        <CircleX aria-hidden />
        <AlertTitle className="text-base/6 font-semibold">{t("loadFailed")}</AlertTitle>
      </Alert>
      <Button
        variant="outline"
        size="xl"
        className="px-5"
        onClick={onRetry}
      >
        {t("state.retry", { ns: "common" })}
      </Button>
    </div>
  )
}
