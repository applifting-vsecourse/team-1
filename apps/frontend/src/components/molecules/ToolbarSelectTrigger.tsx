import { useId, type ComponentProps } from "react"
import { useTranslation } from "react-i18next"

import { SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

// Figma (Design system v2): F6 / Lišta / Výběr s předponou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27921-4835
/**
 * The trigger of a select in an event section's toolbar: 44 px, no label above it — the filter's
 * name is a muted prefix inside the field („Termín  1. týden …“, „Stav  Vše“) and its accessible
 * name. Full width on a phone, as wide as its value from `lg`. A filter set to everything shows just
 * „Vše“ (`isAll`) — the prefix already names it, so „Termín  Všechny termíny“ would say it twice.
 */
export function ToolbarSelectTrigger({
  label,
  isAll = false,
  className,
  ...props
}: Omit<ComponentProps<typeof SelectTrigger>, "children"> & { label: string; isAll?: boolean }) {
  const { t } = useTranslation("common")
  const labelId = useId()
  return (
    <SelectTrigger
      aria-labelledby={labelId}
      className={cn("h-control w-full py-0 lg:w-auto lg:max-w-80", className)}
      {...props}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          id={labelId}
          className="shrink-0 text-sm text-muted-foreground"
        >
          {label}
        </span>
        <span className="min-w-0 truncate">
          <SelectValue>{isAll ? t("toolbarSelect.all") : undefined}</SelectValue>
        </span>
      </span>
    </SelectTrigger>
  )
}
