import { useEffect, useRef, useState } from "react"
import type { UseFormSetFocus } from "react-hook-form"

import type { ReviewField } from "@/features/application-form/components/ApplicationReview/ApplicationReview"
import type {
  ApplicationFormDraft,
  ApplicationFormValues,
} from "@/features/application-form/lib/application-form-schema"

/** The checked values while the review step is open, and the focus moves between the two steps. */
export function useReviewStep(setFocus: UseFormSetFocus<ApplicationFormDraft>) {
  const [review, setReview] = useState<ApplicationFormValues | null>(null)
  const nextField = useRef<ReviewField | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (review) heading.current?.focus()
    else if (nextField.current) {
      setFocus(nextField.current)
      nextField.current = null
    }
  }, [review, setFocus])
  const edit = (field: ReviewField) => {
    nextField.current = field
    setReview(null)
  }
  const backToEditing = () => {
    setReview(null)
    // The heading is the same element in both steps; focus it so the step change is announced.
    heading.current?.focus()
  }
  return { review, setReview, heading, edit, backToEditing }
}
