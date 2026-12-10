import { useCallback, useEffect, useRef, type ComponentProps } from "react"

import { Input } from "@/components/ui/input"
import type { Language } from "@/i18n"

import { groupBeforeInput } from "@/features/economics/lib/amount"

/**
 * The field of an amount in crowns. It separates the thousands in the very edit that is typed, so
 * that the browser keeps it as one step of its undo history.
 */
export function AmountInput({
  ref,
  language,
  ...props
}: ComponentProps<typeof Input> & { language: Language }) {
  const input = useRef<HTMLInputElement | null>(null)
  const setRef = useCallback(
    (node: HTMLInputElement | null) => {
      input.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  useEffect(() => {
    const node = input.current
    if (!node) return
    const onBeforeInput = (event: InputEvent) => {
      groupBeforeInput(event, language)
    }
    node.addEventListener("beforeinput", onBeforeInput)
    return () => {
      node.removeEventListener("beforeinput", onBeforeInput)
    }
  }, [language])

  return (
    <Input
      ref={setRef}
      {...props}
    />
  )
}
