import { useState } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

export function OverPlanTooltip({
  amount,
  className,
  id,
}: {
  amount: number
  className?: string
  id?: string
}) {
  const { t } = useTranslation("economics")
  const [isOpen, setIsOpen] = useState(false)
  const warning = t("consumption.overPlan", { amount: formatCzk(amount) })

  return (
    <TooltipProvider>
      {id ? (
        <span
          id={id}
          className="sr-only"
        >
          {warning}
        </span>
      ) : null}
      <Tooltip
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("text-field-error", className)}
            aria-label={warning}
            onClick={(event) => {
              // Radix ignores touch hover and ordinarily dismisses a tooltip on click.
              event.preventDefault()
              setIsOpen(true)
            }}
          >
            <TriangleAlert aria-hidden />
          </Button>
        </TooltipTrigger>
        <HelpTooltipContent className="w-max">{warning}</HelpTooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
