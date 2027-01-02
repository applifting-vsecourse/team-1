import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

import type { EvaluationMode } from "@/features/events/api/events"

/** One mode in the radio group, with its explanation behind the info button. */
export function EvaluationModeOption({ value }: { value: EvaluationMode }) {
  const { t } = useTranslation("events")
  const name = t(`evaluationMode.${value === "AUTOMATIC" ? "automatic" : "manual"}`)
  return (
    <Label
      htmlFor={`evaluation-mode-${value}`}
      className={cn("cursor-pointer gap-3 rounded-md border border-input bg-card px-4 py-3")}
    >
      <RadioGroupItem
        id={`evaluation-mode-${value}`}
        value={value}
        aria-labelledby={`evaluation-mode-${value}-label`}
      />
      <span id={`evaluation-mode-${value}-label`}>{name}</span>
      {/* A popover, not a tooltip: it opens on tap and on Enter / Space too. */}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("evaluationMode.infoLabel", { mode: name })}
          >
            <Info />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="text-sm">
          {t(`evaluationMode.${value === "AUTOMATIC" ? "automaticHint" : "manualHint"}`)}
        </PopoverContent>
      </Popover>
    </Label>
  )
}
