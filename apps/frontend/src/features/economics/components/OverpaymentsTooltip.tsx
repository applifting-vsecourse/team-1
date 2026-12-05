import { useState } from "react"
import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { formatCzk } from "@/lib/money"

export function OverpaymentsTooltip({ amount }: { amount: number }) {
  const { t } = useTranslation("economics")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <TooltipProvider>
      <Tooltip
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="-my-1.5 size-8"
            aria-label={t("result.overpaymentsHelp")}
            onClick={(event) => {
              // Radix ignores touch hover and ordinarily dismisses a tooltip on click.
              event.preventDefault()
              setIsOpen(true)
            }}
          >
            <Info aria-hidden />
          </Button>
        </TooltipTrigger>
        <HelpTooltipContent>
          {t("result.overpayments", { amount: formatCzk(amount) })}
        </HelpTooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
