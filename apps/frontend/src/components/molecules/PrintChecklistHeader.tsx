import { useTranslation } from "react-i18next"

import { LogoSymbol } from "@/components/atoms/Logo"
import type { Checklist } from "@/components/molecules/PrintChecklist"
import { cn } from "@/lib/utils"

// Figma (Design system v2): Tisk · seznam pro spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-38263 (strana 2: 28020-38367)
export function PrintChecklistHeader({ checklist }: { checklist: Checklist }) {
  const { t } = useTranslation("common")
  const { context, headline, isHeaderRepeated, rows, summary, title } = checklist
  return (
    <header className="flex break-inside-avoid items-start justify-between gap-4">
      <div className="min-w-0 wrap-anywhere">
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className={cn("text-sm", isHeaderRepeated ? "font-medium" : "font-normal")}>
          {headline}
        </p>
        <p className="text-sm font-normal">
          {[context, t("checklist.participants", { count: rows.length }), summary]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 text-base font-semibold">
        <LogoSymbol className="size-5 text-logo-symbol" />
        togena
      </div>
    </header>
  )
}
