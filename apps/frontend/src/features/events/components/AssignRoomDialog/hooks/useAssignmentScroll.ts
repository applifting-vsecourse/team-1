import { useLayoutEffect, useRef } from "react"

export function useAssignmentScroll(roomId: string | undefined) {
  const contentRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const termsRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    const terms = termsRef.current
    if (!list || !roomId) return

    // A different room resets the default choices even when both lists keep their size.
    if (terms) terms.scrollTop = 0
    const observer = new ResizeObserver(() => {
      const picked = list.querySelector('[role="radio"][aria-checked="true"]')?.closest("label")
      if (!terms?.childElementCount) {
        picked?.scrollIntoView({ block: "nearest" })
        return
      }

      // Scrolling all ancestors of the room would hide the terms in short windows.
      if (picked) {
        const bottom = picked.offsetTop + picked.offsetHeight
        if (picked.offsetHeight > list.clientHeight) {
          // A long room name can wrap past the list height. The radio is centred on the row.
          list.scrollTop = picked.offsetTop + (picked.offsetHeight - list.clientHeight) / 2
        } else if (picked.offsetTop < list.scrollTop) list.scrollTop = picked.offsetTop
        else if (bottom > list.scrollTop + list.clientHeight) {
          list.scrollTop = bottom - list.clientHeight
        }
      }
      terms.scrollIntoView({ block: "nearest" })
      // The footer can grow while editing another term. Keep that choice and its label together.
      const choice =
        terms.querySelector('[role="checkbox"]:focus') ??
        terms.querySelector('[role="checkbox"][aria-checked="true"]')
      choice?.parentElement?.scrollIntoView({ block: "nearest" })
    })
    for (const element of [contentRef.current, list, terms]) {
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [roomId])

  return { contentRef, listRef, termsRef }
}
