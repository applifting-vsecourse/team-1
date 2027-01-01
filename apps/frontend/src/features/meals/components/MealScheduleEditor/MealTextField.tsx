import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type MealTextFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  maxLength?: number
  isDisabled: boolean
  /** Shown under the input, which is then marked invalid. */
  error?: string
}

/** A required field of the meal dialog. */
export function MealTextField({
  id,
  label,
  value,
  onChange,
  maxLength,
  isDisabled,
  error,
}: MealTextFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        required
        disabled={isDisabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? (
        <p
          id={`${id}-error`}
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
