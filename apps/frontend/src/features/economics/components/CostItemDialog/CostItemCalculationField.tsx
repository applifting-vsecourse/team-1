import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormField } from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import { COST_CALCULATIONS, type CostCalculation } from "@/features/economics/api/costs"
import type { CostItemValues } from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

export function CostItemCalculationField({
  control,
  onSelect,
}: {
  control: Control<CostItemValues>
  /** Called before the field takes the new value. */
  onSelect: (calculation: CostCalculation) => void
}) {
  const { t } = useTranslation("economics")
  return (
    <FormField
      control={control}
      name="calculation"
      render={({ field }) => (
        <div className="flex flex-col gap-2">
          <Label
            id="cost-item-calculation"
            className="leading-5"
          >
            {t("columns.calculation")}
          </Label>
          <RadioGroup
            ref={field.ref}
            name={field.name}
            value={field.value}
            onValueChange={(next) => {
              onSelect(next as CostCalculation)
              field.onChange(next)
            }}
            aria-labelledby="cost-item-calculation"
            className="gap-2"
          >
            {COST_CALCULATIONS.map((option) => (
              <div
                key={option}
                className="flex items-center gap-3"
              >
                <RadioGroupItem
                  value={option}
                  id={`cost-item-${option}`}
                  className="size-5"
                />
                <Label
                  htmlFor={`cost-item-${option}`}
                  className="text-base font-normal"
                >
                  {t(`calculation.${option}`)}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
      )}
    />
  )
}
