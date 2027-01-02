import { useRef, useState } from "react"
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

// The shape of `HH:mm`, `H.mm` or `HHmm` while it is being typed; the range is checked on submit.
const PARTIAL_TIME = /^\d{0,2}[:.]?\d{0,2}$/

// Figma v2: Time field · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=15271-7309
export function TimeSelect({
  value,
  onChange,
  hasSuggestions = true,
  type = hasSuggestions ? "time" : "text",
  className,
  suggestionLabel,
  ...props
}: {
  value: string
  onChange: (value: string) => void
  hasSuggestions?: boolean
  suggestionLabel?: string
} & Omit<React.ComponentProps<typeof Input>, "onChange" | "value">) {
  const { t } = useTranslation("common")
  const chooseTimeLabel = suggestionLabel ?? t("dateField.chooseTime")
  const fieldRef = useRef<HTMLDivElement>(null)
  const [menuWidth, setMenuWidth] = useState<number>()
  // The range dialog displays editable 24-hour times regardless of the native time input locale.
  const field = (
    <Input
      {...props}
      type={type}
      step={type === "time" ? 60 : undefined}
      className={cn(
        "tabular-nums",
        hasSuggestions && "pr-12 [&::-webkit-calendar-picker-indicator]:hidden",
        className,
      )}
      value={value}
      onBlur={(event) => {
        // Submitting with Enter disables the field, which blurs it; reporting a change then would
        // make the form drop the write in progress.
        if (event.currentTarget.disabled) return props.onBlur?.(event)
        const normalized = parseTimeInput(event.currentTarget.value)
        if (type === "text" && normalized && normalized !== value) onChange(normalized)
        props.onBlur?.(event)
      }}
      onChange={(event) => {
        // The native time input filters on its own; a text one has to be told.
        if (type !== "text") return onChange(event.target.value)
        // Spaces are dropped, not refused, so a pasted `8 : 30` still goes in.
        const typed = event.target.value.replace(/\s/g, "")
        if (PARTIAL_TIME.test(typed)) onChange(typed)
      }}
    />
  )
  if (!hasSuggestions) return field

  return (
    <div
      ref={fieldRef}
      className="relative"
    >
      {field}
      <Select
        value={value}
        onValueChange={onChange}
        disabled={props.disabled}
        onOpenChange={(isOpen) => {
          if (isOpen) setMenuWidth(fieldRef.current?.getBoundingClientRect().width)
        }}
      >
        <LabelTooltip label={chooseTimeLabel}>
          <SelectPrimitive.Trigger
            aria-label={chooseTimeLabel}
            className="group absolute inset-y-0 right-0 flex items-center pr-1 outline-none disabled:pointer-events-none"
          >
            <span className="grid size-control place-items-center rounded-control text-muted-foreground group-focus-visible:outline-2 group-focus-visible:outline-ring group-disabled:pointer-events-none group-disabled:opacity-45">
              <Clock
                aria-hidden="true"
                className="size-5"
              />
            </span>
          </SelectPrimitive.Trigger>
        </LabelTooltip>
        <SelectContent
          align="end"
          className="max-h-50.5"
          style={{ width: menuWidth }}
        >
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
