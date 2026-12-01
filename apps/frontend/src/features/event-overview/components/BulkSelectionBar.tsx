import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

// Figma (Design system v2): #872 Výběr přihlášek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-4844 (mobile 28030-5815)
// Figma (Design system): original US-107 Vybrané přihlášky · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15803-15850 (mobile 15803-16041)
export function BulkSelectionBar({
  count,
  onEvaluate,
  onReject,
}: {
  count: number
  onEvaluate: () => void
  onReject: () => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t border-border-strong bg-card px-4 py-3 md:static md:order-first md:mx-0 md:flex-row md:items-center md:justify-between md:rounded-lg md:border md:border-border">
      <p
        role="status"
        aria-atomic="true"
        className="text-sm tabular-nums md:font-medium md:text-muted-foreground"
      >
        {t("bulkEvaluation.selectedCount", { count })}
      </p>
      <div className="grid grid-cols-2 gap-2 md:flex md:gap-3">
        <Button
          size="lg"
          variant="ghost"
          className="h-auto min-h-11 whitespace-normal max-md:border max-md:border-border-strong max-md:bg-card max-md:hover:bg-secondary"
          onClick={onReject}
        >
          {t("bulkDecision.reject")}
        </Button>
        <Button
          size="lg"
          className="h-auto min-h-11 whitespace-normal md:min-h-10"
          onClick={onEvaluate}
        >
          {t("bulkEvaluation.action")}
        </Button>
      </div>
    </div>
  )
}
