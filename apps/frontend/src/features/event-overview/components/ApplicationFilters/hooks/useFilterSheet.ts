import { useEffect, useState } from "react"

/** Whether the filter sheet is open. It closes on a wide screen, where the toolbar has the filters. */
export function useFilterSheet() {
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    if (!window.matchMedia) return
    const desktop = window.matchMedia("(min-width: 1024px)")
    const closeOnDesktop = () => {
      if (desktop.matches) setIsOpen(false)
    }
    desktop.addEventListener("change", closeOnDesktop)
    return () => desktop.removeEventListener("change", closeOnDesktop)
  }, [])
  return { isOpen, setIsOpen }
}
