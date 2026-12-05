import { useRef, useState } from "react"
import { useRouter } from "@tanstack/react-router"

/**
 * Tells a save that finishes late whether the user already left its form (browser Back). The form
 * stays mounted until a started navigation finishes, so the history location is checked as well.
 */
export function useLeftForm() {
  const { history } = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [openedAt] = useState(() => history.location.pathname)
  const hasLeft = () => !formRef.current || history.location.pathname !== openedAt
  return { formRef, hasLeft }
}
