import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/** Below lg the chosen organization stands under the filters and is removed by pressing it. */
export function ActiveOrganizationFilter({
  name,
  onRemove,
}: {
  name: string | undefined
  onRemove: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <div
      role="group"
      aria-label={t("list.activeFilters")}
      className="flex flex-wrap gap-2 lg:hidden"
    >
      <Button
        variant="outline"
        size="lg"
        className="h-auto min-h-control max-w-full"
        aria-label={t("list.removeFilter", { filter: name })}
        onClick={onRemove}
      >
        <span className="min-w-0 text-left break-words whitespace-normal">{name}</span>
        <X
          aria-hidden
          className="size-4 shrink-0"
        />
      </Button>
    </div>
  )
}
