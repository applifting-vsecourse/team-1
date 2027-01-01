import type { ComponentProps } from "react"

import { Input } from "@/components/ui/input"

type OrganizationFieldProps = ComponentProps<typeof Input> & {
  id: string
  label: string
  /** Shown under the input. */
  error?: string
}

export function OrganizationField({ id, label, error, ...inputProps }: OrganizationFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className="text-sm font-medium"
      >
        {label}
      </label>
      <Input
        id={id}
        {...inputProps}
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
