import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/** An applied filter; pressing it removes the filter. */
export function ApplicationFilterChip({
  name,
  className,
  onRemove,
}: {
  name: string
  className?: string
  onRemove: () => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Button
      variant="outline"
      size="lg"
      className={className}
      aria-label={t("applications.removeFilter", { filter: name })}
      onClick={onRemove}
    >
      <span className="min-w-0 text-left break-words whitespace-normal">{name}</span>
      <X
        className="size-4 shrink-0"
        aria-hidden="true"
      />
    </Button>
  )
}
