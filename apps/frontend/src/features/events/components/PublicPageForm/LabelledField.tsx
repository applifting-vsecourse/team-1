import type { ReactNode } from "react"

import { Label } from "@/components/ui/label"

import type { PublicPageError } from "@/features/events/components/PublicPageForm/lib/public-page"

import { FieldError } from "./FieldError"

/** One labelled field of the public page with its error under it. */
export function LabelledField({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error: PublicPageError | undefined
  /** The control; it gets the id and the error attributes to spread on itself. */
  children: (control: {
    id: string
    "aria-invalid": true | undefined
    "aria-describedby": string | undefined
  }) => ReactNode
}) {
  const errorId = `${id}-error`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
      })}
      <FieldError
        id={errorId}
        error={error}
      />
    </div>
  )
}
