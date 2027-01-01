import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

export function ClosedBadge({ id }: { id?: string }) {
  const { t } = useTranslation("economics")
  return (
    <Badge
      id={id}
      className="bg-wash"
    >
      {t("closed.badge")}
    </Badge>
  )
}
