import { useLayoutEffect, type RefObject } from "react"

/**
 * Publishes the bar's current height as `--price-bar-height` on `<html>`: global.css pads the end of
 * the page by it and keeps a focused field clear of it, with the rows open or an error shown too.
 */
export function usePublishedHeight(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const root = document.documentElement
    const publish = () => root.style.setProperty("--price-bar-height", `${element.offsetHeight}px`)
    publish()
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(publish)
    observer?.observe(element)
    return () => {
      observer?.disconnect()
      root.style.removeProperty("--price-bar-height")
    }
  }, [ref])
}
