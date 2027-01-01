import { useEffect, useState } from "react"

/** True while the element is scrolled out of the viewport; where unsupported the bar stays hidden. */
export function useScrolledOut(element: HTMLElement | null): boolean {
  const [isOut, setIsOut] = useState(false)
  useEffect(() => {
    if (!element || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) =>
      setIsOut(entry ? !entry.isIntersecting && entry.boundingClientRect.bottom <= 0 : false),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  return isOut
}
