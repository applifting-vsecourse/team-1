import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"

export function ExceededWarning({ count }: { count: number }) {
  const { t } = useTranslation("transport")
  if (count <= 0) return null
  return (
    <Alert variant="warning">
      <TriangleAlert aria-hidden />
      <AlertDescription>{t("exceededWarning", { count })}</AlertDescription>
    </Alert>
  )
}
