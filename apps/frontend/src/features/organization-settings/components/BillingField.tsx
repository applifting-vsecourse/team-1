import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Props = {
  id: string
  label: string
  value: string
  placeholder?: string
  isReadOnly: boolean
  isRequired: boolean
  error?: string
  onChange: (value: string) => void
}

export function BillingField({
  id,
  label,
  value,
  placeholder,
  isReadOnly,
  isRequired,
  error,
  onChange,
}: Props) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{isRequired ? `${label} *` : label}</Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        readOnly={isReadOnly}
        aria-required={isRequired}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-sm text-field-error"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
