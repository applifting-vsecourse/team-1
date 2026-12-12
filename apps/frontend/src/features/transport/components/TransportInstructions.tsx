import { useId, useLayoutEffect, useRef, useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import { departureText } from "@/features/transport/lib/departure"

// Figma (Design system v2): Vybrat dopravu · pokyny sbalené · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-68434 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-68747
// Figma (Design system v2): Vybrat dopravu · pokyny rozbalené · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-69028 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-69337
export function TransportInstructions({
  departureAt,
  departurePlace,
  instructions,
}: {
  departureAt: string | null
  departurePlace: string | null
  instructions: string | null
}) {
  const { t } = useTranslation("transport")
  const instructionsId = useId()
  const textRef = useRef<HTMLParagraphElement>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [canExpand, setCanExpand] = useState(false)

  useLayoutEffect(() => {
    const paragraph = textRef.current
    if (!paragraph) return
    const measure = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(paragraph).lineHeight)
      setCanExpand(paragraph.scrollHeight > 3 * lineHeight + 1)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(paragraph)
    document.fonts?.addEventListener("loadingdone", measure)
    measure()
    return () => {
      observer.disconnect()
      document.fonts?.removeEventListener("loadingdone", measure)
    }
  }, [instructions, isExpanded])

  return (
    <Card className="gap-4 p-4">
      {departureAt ? (
        <div className="flex flex-col gap-1">
          <h4 className="font-semibold">{t("departureTitle")}</h4>
          <p>{departureText(departureAt, t("at"))}</p>
          <p className="wrap-anywhere">{departurePlace}</p>
        </div>
      ) : null}
      {instructions ? (
        <div className="flex flex-col gap-2 not-first:border-t not-first:border-border not-first:pt-4">
          <h4 className="font-semibold">{t("instructionsTitle")}</h4>
          <p
            id={instructionsId}
            ref={textRef}
            className={cn(
              "leading-6 wrap-anywhere whitespace-pre-line",
              !isExpanded && "line-clamp-3",
            )}
          >
            {instructions}
          </p>
          {canExpand ? (
            <Button
              type="button"
              variant="link"
              className="self-start px-0 underline"
              aria-expanded={isExpanded}
              aria-controls={instructionsId}
              onClick={() => setIsExpanded((isOpen) => !isOpen)}
            >
              {isExpanded ? t("instructionsShowLess") : t("instructionsShowMore")}
              {isExpanded ? (
                <ChevronUp
                  aria-hidden
                  className="size-4"
                />
              ) : (
                <ChevronDown
                  aria-hidden
                  className="size-4"
                />
              )}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}
