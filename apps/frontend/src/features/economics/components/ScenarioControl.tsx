import { useId, useState } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { currentLanguage } from "@/i18n"

import { parseAmount } from "@/features/economics/lib/amount"

// Figma (Design system v2): Ovládání · Počet účastníků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-143230; mobil 27782-145341
export function ScenarioControl({
  label,
  value,
  onChange,
  format,
  limit,
  sliderMax,
  step = 1,
  minLabel,
  maxLabel,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  /** How the field shows the value while it is not being edited. */
  format: (value: number) => string
  /** The highest value the field takes. */
  limit: number
  sliderMax: number
  step?: number
  minLabel: string
  maxLabel: string
}) {
  const id = useId()
  // What is typed, until the field loses the focus.
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <div className="grid grid-cols-[1fr_7.5rem] items-center gap-x-2 gap-y-2 md:grid-cols-[10.5rem_1fr_9rem] md:items-start md:gap-x-6">
      <Label
        htmlFor={id}
        className="md:pt-3"
      >
        {label}
      </Label>
      <Input
        id={id}
        inputMode="numeric"
        className="tabular-nums md:order-last"
        value={draft ?? format(value)}
        // The text stays as formatted on focus, so nothing rewrites it under the cursor.
        onFocus={(event) => {
          event.currentTarget.select()
        }}
        onChange={(event) => {
          setDraft(event.target.value)
          const typed = parseAmount(event.target.value.replace(/Kč|CZK/, ""), currentLanguage())
          if (typed !== null) onChange(Math.min(typed, limit))
        }}
        onBlur={() => {
          setDraft(null)
        }}
      />
      <div className="col-span-2 min-w-0 md:col-span-1">
        <Slider
          aria-label={label}
          min={0}
          max={sliderMax}
          step={step}
          value={[Math.min(value, sliderMax)]}
          onValueChange={([next]) => {
            if (next === undefined) return
            setDraft(null)
            onChange(next)
          }}
        />
        <div className="-mt-2 flex justify-between gap-2 text-xs/4.5 font-medium text-muted-foreground">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      </div>
    </div>
  )
}
