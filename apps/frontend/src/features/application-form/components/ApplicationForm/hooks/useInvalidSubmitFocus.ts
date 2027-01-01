import { useEffect, useState, type RefObject } from "react"

import { focusFirstInvalidField } from "@/lib/focus-first-invalid"

/** Moves focus to the first invalid field after every submission that was refused. */
export function useInvalidSubmitFocus(formRef: RefObject<HTMLFormElement | null>) {
  const [invalidSubmitCount, setInvalidSubmitCount] = useState(0)
  // After the failed submission has rendered its errors, the first invalid control is in the DOM.
  useEffect(() => {
    const element = formRef.current
    if (!element || invalidSubmitCount === 0 || focusFirstInvalidField(element)) return
    // Field controllers can publish their aria-invalid state after the form renders.
    const frame = requestAnimationFrame(() => {
      if (!focusFirstInvalidField(element)) {
        element.querySelector<HTMLElement>('[role="alert"]')?.focus()
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [invalidSubmitCount, formRef])
  const reportInvalidSubmit = () => setInvalidSubmitCount((count) => count + 1)
  return { invalidSubmitCount, reportInvalidSubmit }
}
