import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function DialogStep({
  step,
  total,
  title,
  navigation,
}: {
  step: number
  total: number
  title: string
  navigation?: {
    titles: string[]
    disabled: boolean
    onStepChange: (step: number) => void
  }
}) {
  const { t } = useTranslation("common")
  const label = useRef<HTMLParagraphElement>(null)
  const previousStep = useRef(step)

  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step
      label.current?.focus()
    }
  }, [step])

  return (
    <div className="flex flex-col gap-2">
      <p
        ref={label}
        tabIndex={-1}
        className="rounded-sm text-sm text-muted-foreground"
      >
        {t("dialogStep.label", { step, total, title })}
      </p>
      <div
        aria-hidden={navigation ? undefined : true}
        className="flex items-end gap-1"
      >
        {Array.from({ length: total }, (_, index) => {
          const segment = (
            <span
              aria-hidden
              className={cn(
                "block h-0.75 flex-1 rounded-full bg-border",
                navigation && "w-full flex-none",
                index + 1 < step && "bg-border-strong",
                index + 1 === step && "bg-nav-indicator",
              )}
            />
          )
          return navigation ? (
            <Button
              key={index}
              type="button"
              variant="ghost"
              size="lg"
              aria-current={index + 1 === step ? "step" : undefined}
              className="h-auto min-h-control flex-1 flex-col items-start justify-end gap-1 px-0 pb-0 text-left whitespace-normal"
              disabled={navigation.disabled}
              onClick={() => navigation.onStepChange(index + 1)}
            >
              {navigation.titles[index]}
              {segment}
            </Button>
          ) : (
            <span
              className="flex-1"
              key={index}
            >
              {segment}
            </span>
          )
        })}
      </div>
    </div>
  )
}
