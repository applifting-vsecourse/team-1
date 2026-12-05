import { Clock } from "lucide-react"
import { Select as SelectPrimitive } from "radix-ui"
import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { LabelTooltip } from "@/components/ui/label-tooltip"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { parseTimeInput } from "@/lib/date-input"
import { cn } from "@/lib/utils"

const HALF_HOURS = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, "0")
  return hours + (index % 2 === 0 ? ":00" : ":30")
})

// Figma v2: Time field · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=15271-7309
export function TimeSelect({
  value,
  onChange,
  hasSuggestions = true,
  ...props
}: { value: string; onChange: (value: string) => void; hasSuggestions?: boolean } & Omit<
  React.ComponentProps<typeof Input>,
  "onChange" | "value"
>) {
  const { t } = useTranslation("common")
  // The range dialog displays editable 24-hour times regardless of the native time input locale.
  const field = (
    <Input
      {...props}
      type={hasSuggestions ? "time" : "text"}
      step={hasSuggestions ? 60 : undefined}
      className={cn(
        "tabular-nums",
        hasSuggestions && "pr-12 [&::-webkit-calendar-picker-indicator]:hidden",
      )}
      value={value}
      onBlur={(event) => {
        const normalized = parseTimeInput(event.currentTarget.value)
        if (!hasSuggestions && normalized && normalized !== value) onChange(normalized)
        props.onBlur?.(event)
      }}
      onChange={(event) => onChange(event.target.value)}
    />
  )
  if (!hasSuggestions) return field

  return (
    <div className="relative">
      {field}
      <Select
        value={value}
        onValueChange={onChange}
        disabled={props.disabled}
      >
        {/* The full-width anchor aligns the menu with the field. Only the clock intercepts pointer input. */}
        <LabelTooltip label={t("dateField.chooseTime")}>
          <SelectPrimitive.Trigger
            aria-label={t("dateField.chooseTime")}
            className="group pointer-events-none absolute inset-0 flex w-full items-center justify-end pr-1 outline-none"
          >
            <span className="pointer-events-auto grid size-control place-items-center rounded-control text-muted-foreground group-focus-visible:outline-2 group-focus-visible:outline-ring group-disabled:pointer-events-none group-disabled:opacity-45">
              <Clock
                aria-hidden="true"
                className="size-5"
              />
            </span>
          </SelectPrimitive.Trigger>
        </LabelTooltip>
        <SelectContent className="max-h-50.5">
          {HALF_HOURS.map((time) => (
            <SelectItem
              key={time}
              value={time}
            >
              {time}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
