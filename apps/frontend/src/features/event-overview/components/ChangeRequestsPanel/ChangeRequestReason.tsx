import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export function ChangeRequestReason({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="change-request-reason">{t("changeRequests.reason")}</Label>
      <Textarea
        id="change-request-reason"
        className="min-h-32 rounded-xl shadow-none"
        value={value}
        maxLength={1000}
        placeholder={t("changeRequests.reasonPlaceholder")}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
