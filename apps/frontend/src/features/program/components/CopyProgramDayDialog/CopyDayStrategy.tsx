import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import type { ProgramCopyStrategy } from "@/features/program/api/program"

/** Add to or replace the blocks the target day already has. */
export function CopyDayStrategy({
  existingCount,
  strategy,
  isDisabled,
  onChange,
}: {
  existingCount: number
  strategy: ProgramCopyStrategy
  isDisabled: boolean
  onChange: (strategy: ProgramCopyStrategy) => void
}) {
  const { t } = useTranslation("program")
  return (
    <div className="space-y-2">
      <p
        id="copy-day-strategy"
        className="text-sm font-medium"
      >
        {t("copyDay.strategy", {
          blocks: t("copyDay.blockCount", { count: existingCount }),
        })}
      </p>
      <RadioGroup
        aria-labelledby="copy-day-strategy"
        disabled={isDisabled}
        value={strategy}
        onValueChange={(value) => onChange(value === "REPLACE" ? "REPLACE" : "ADD")}
      >
        <Label className="min-h-9 font-normal">
          <RadioGroupItem value="ADD" />
          {t("copy.strategyAdd")}
        </Label>
        <Label className="min-h-9 font-normal">
          <RadioGroupItem value="REPLACE" />
          {t("copy.strategyReplace")}
        </Label>
      </RadioGroup>
    </div>
  )
}
