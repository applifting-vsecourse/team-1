import type { ReactNode } from "react"

/** The buttons under every step, the main one last: on the right, on a phone on top. */
export function ManualStepActions({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"
      onClickCapture={(event) => {
        // The second click of a double click lands on the next step: it must not skip it or leave.
        if (event.detail > 1) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
    >
      {children}
    </div>
  )
}
