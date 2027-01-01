import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

// Figma: Rozdělení do pokojů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-4837 (360 px: 28352-5214)
export function RoomDistributionCard({
  actions,
  publication,
  notices,
}: {
  actions: ReactNode
  publication: ReactNode
  notices: ReactNode
}) {
  const { t } = useTranslation("events")
  const row = useRef<HTMLDivElement>(null)
  const [isWide, setIsWide] = useState(false)

  useLayoutEffect(() => {
    const element = row.current
    if (!element) return

    let previousDirection = "column"
    const observer = new ResizeObserver(() => {
      // Follow the container query so visual and keyboard order agree in every browser.
      const direction = getComputedStyle(element).flexDirection
      if (direction === previousDirection) return
      previousDirection = direction

      const focused = document.activeElement
      flushSync(() => setIsWide(direction === "row"))
      if (
        focused instanceof HTMLElement &&
        element.contains(focused) &&
        document.activeElement !== focused
      ) {
        focused.focus({ preventScroll: true })
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const controls = {
    actions: (
      <div
        key="actions"
        className="flex flex-col gap-3 @2xl:flex-row"
      >
        {actions}
      </div>
    ),
    publication: <Fragment key="publication">{publication}</Fragment>,
  }

  return (
    <Card className="@container gap-3 p-4 print:hidden">
      <h2 className="text-xl font-semibold">{t("roomsPublication.title")}</h2>
      <div
        ref={row}
        className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between"
      >
        {isWide
          ? [controls.actions, controls.publication]
          : [controls.publication, controls.actions]}
      </div>
      {notices}
    </Card>
  )
}
