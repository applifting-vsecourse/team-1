import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

import type { EvaluationMode } from "@/features/events/api/events"

import { EVALUATION_MODES } from "./constants"

export function LockedChoices({ selected }: { selected: EvaluationMode }) {
  const { t } = useTranslation("events")
  const groupId = useId()
  return (
    <RadioGroup
      disabled
      value={selected}
      aria-label={t("evaluationMode.legend")}
      className="grid gap-4"
    >
      {EVALUATION_MODES.map((mode) => {
        const id = `${groupId}-${mode}`
        const name = t(mode === "AUTOMATIC" ? "evaluationMode.automatic" : "evaluationMode.manual")
        return (
          <Label
            key={mode}
            htmlFor={id}
            className={cn(
              // Like the step of the new-event wizard: the radio carries the choice, no tinted card (F8).
              "flex-col items-start gap-1 rounded-md border border-input bg-card px-4 py-3",
            )}
          >
            <span className="flex items-center gap-3 py-2">
              <RadioGroupItem
                value={mode}
                id={id}
                aria-labelledby={id + "-label"}
                aria-describedby={id + "-hint"}
              />
              <span id={id + "-label"}>{name}</span>
            </span>
            <span
              id={id + "-hint"}
              className="text-sm font-normal text-muted-foreground"
            >
              {t(
                mode === "AUTOMATIC" ? "evaluationMode.automaticHint" : "evaluationMode.manualHint",
              )}
            </span>
          </Label>
        )
      })}
    </RadioGroup>
  )
}
