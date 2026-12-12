import { createElement } from "react"
import { toast } from "sonner"

import { ToastDismissButton } from "@/components/atoms/ToastDismissButton"

/** Success and info toasts disappear after 4 s, warning and error after 8 s. */
export const TOAST_DURATION = { success: 4000, info: 4000, warning: 8000, error: 8000 } as const

type Tone = keyof typeof TOAST_DURATION

const show = (tone: Tone, title: string, description?: string, id?: string) => {
  const toastId: string | number = toast[tone](title, {
    description,
    duration: TOAST_DURATION[tone],
    ...(id && { id }),
    cancel: createElement(ToastDismissButton, { onDismiss: () => toast.dismiss(toastId) }),
  })
  return toastId
}

/**
 * The one way to show a toast. Title = result of the action, description only when it adds
 * information. A toast has no buttons or links and never carries what the user needs for the
 * next step; a form that stays open shows its error in an Alert instead (DESIGN.md, Toasts).
 */
export const notify = {
  success: (title: string, description?: string, id?: string) =>
    show("success", title, description, id),
  info: (title: string, description?: string, id?: string) => show("info", title, description, id),
  warning: (title: string, description?: string, id?: string) =>
    show("warning", title, description, id),
  error: (title: string, description?: string) => show("error", title, description),
}
