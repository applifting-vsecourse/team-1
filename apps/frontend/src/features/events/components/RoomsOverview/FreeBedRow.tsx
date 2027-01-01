import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

export function FreeBedRow({ rowClass, extra }: { rowClass: string; extra: ReactNode }) {
  const { t } = useTranslation("events")
  return (
    <li className={cn(rowClass, "bg-muted print:bg-transparent")}>
      <span
        aria-hidden
        className="size-3 shrink-0 rounded-full border border-dashed border-input print:hidden"
      />
      <span className="flex-1 text-muted-foreground print:flex-none print:text-xs print:text-black/70 print:lowercase">
        {t("roomOverview.freeBed")}
      </span>
      <span
        aria-hidden
        className="hidden h-4 flex-1 border-b border-black print:block"
      />
      {extra}
    </li>
  )
}
