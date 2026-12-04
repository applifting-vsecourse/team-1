import { useId } from "react"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

type Strategy = "ADD" | "REPLACE"

export function CopyStrategy({
  label,
  add,
  replace,
  value,
  onChange,
  disabled: isDisabled,
}: {
  label: string
  add: string
  replace: string
  value: Strategy
  onChange: (value: Strategy) => void
  disabled: boolean
}) {
  const id = useId()
  return (
    <RadioGroup
      aria-label={label}
      className="gap-1"
      value={value}
      onValueChange={(next) => onChange(next === "REPLACE" ? "REPLACE" : "ADD")}
      disabled={isDisabled}
    >
      {(["ADD", "REPLACE"] as const).map((option) => (
        <div
          key={option}
          className="flex items-center gap-3"
        >
          <RadioGroupItem
            id={`${id}-${option}`}
            value={option}
          />
          <Label
            htmlFor={`${id}-${option}`}
            className="min-h-control flex-1 text-base font-normal"
          >
            {option === "ADD" ? add : replace}
          </Label>
        </div>
      ))}
    </RadioGroup>
  )
}
