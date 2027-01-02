import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

/**
 * The heading of the page or of the capacity confirmation. It takes the focus when one replaces the
 * other, because the pressed button is gone; between the numbered steps `DialogStep` does that.
 */
export function ManualHeading({ isCapacity }: { isCapacity: boolean }) {
  const { t } = useTranslation("eventOverview")
  const heading = useRef<HTMLHeadingElement>(null)
  const wasCapacity = useRef(isCapacity)

  useEffect(() => {
    if (wasCapacity.current !== isCapacity) {
      wasCapacity.current = isCapacity
      heading.current?.focus()
    }
  }, [isCapacity])

  return (
    <h2
      ref={heading}
      tabIndex={-1}
      className="rounded-sm text-2xl font-bold tracking-tight"
    >
      {t(isCapacity ? "manual.overCapacity" : "manual.title")}
    </h2>
  )
}
