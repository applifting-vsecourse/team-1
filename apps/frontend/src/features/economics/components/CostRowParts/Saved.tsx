import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

export function Saved({ item, id }: { item: { closed: boolean; saved: number }; id?: string }) {
  const { t } = useTranslation("economics")
  if (!item.closed || item.saved <= 0) return null
  return (
    <span
      id={id}
      className="block text-xs/4.5 font-medium text-muted-foreground"
    >
      {t("closed.saved", { amount: formatCzk(item.saved) })}
    </span>
  )
}
