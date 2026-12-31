import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

/** The pill next to the name of a closed item. */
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
