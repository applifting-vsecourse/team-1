import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Opens the embedded overview and says how many wishes need attention. */
export function WishesToggle({
  attentionCount,
  panelId,
  isExpanded,
  isDisabled,
  onToggle,
}: {
  /** Undefined until the wishes are loaded. */
  attentionCount: number | undefined
  panelId: string
  isExpanded: boolean
  isDisabled: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="@2xl:min-w-50"
      disabled={isDisabled}
      aria-label={
        attentionCount === undefined
          ? undefined
          : t("roomWishes.showUnfulfilled", { count: attentionCount })
      }
      aria-expanded={isExpanded}
      aria-controls={panelId}
      onClick={onToggle}
    >
      {t("roomWishes.showUnfulfilledWithoutCount")}
      {attentionCount === undefined ? null : (
        <Badge
          size="sm"
          className="min-w-5 border-0 bg-brand-warm text-brand-warm-foreground tabular-nums"
          aria-hidden
        >
          {attentionCount}
        </Badge>
      )}
      <ChevronDown
        className={cn("text-muted-foreground", isExpanded && "rotate-180")}
        aria-hidden
      />
    </Button>
  )
}
