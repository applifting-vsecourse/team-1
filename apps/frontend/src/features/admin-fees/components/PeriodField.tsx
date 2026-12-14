import { useId } from "react"

import { DateField } from "@/components/molecules/DateField"
import { Label } from "@/components/ui/label"

/** A date field like the others in the app: the name above the field, the calendar behind the icon. */
export function PeriodField({
  label,
  ...props
}: {
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
}) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-2 md:w-52">
      <Label htmlFor={id}>{label}</Label>
      <DateField
        {...props}
        id={id}
        className="h-control py-0 pr-12"
      />
    </div>
  )
}
