import { useState } from "react"

/**
 * The filters, search and page of a list, kept for the browser tab so that coming back from a
 * detail (the back link or the browser's Back) shows the same list.
 */
export function useRememberedView<T extends object>(key: string, initial: T) {
  const storageKey = `togena:list-view:${key}`
  const [view, setView] = useState<T>(() => {
    try {
      return { ...initial, ...(JSON.parse(sessionStorage.getItem(storageKey) ?? "{}") as object) }
    } catch {
      return initial
    }
  })
  const update = (patch: Partial<T>) =>
    setView((current) => {
      const next = { ...current, ...patch }
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        // A full or blocked storage only loses the remembered view.
      }
      return next
    })
  return [view, update] as const
}
