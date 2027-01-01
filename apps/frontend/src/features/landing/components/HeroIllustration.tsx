import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import CampIllustration from "@/assets/illustrations/camp.svg?react"
import { Sticker } from "@/components/atoms/Sticker"
import { formatDateRange } from "@/lib/date"
import { cn } from "@/lib/utils"

// M31 assembles the camp on the first load only, not when the visitor comes back to the landing.
let hasAssembled = false

/** The camp with a sample term that gets confirmed: decorative, the copy says the same. */
export function HeroIllustration() {
  const { t } = useTranslation("landing")
  const [shouldAssemble] = useState(() => !hasAssembled)

  useEffect(() => {
    hasAssembled = true
  }, [])

  return (
    <div
      aria-hidden
      className={cn(
        "relative mx-auto w-full max-w-80 pb-12 lg:max-w-150 lg:pb-0",
        shouldAssemble && "brand-assemble",
      )}
    >
      <CampIllustration className="h-auto w-full" />
      <div className="absolute top-[77%] left-0 flex flex-col gap-0.5 rounded-lg border border-border-strong bg-card px-4 py-3 text-sm whitespace-nowrap lg:top-[83.5%] lg:left-[8%]">
        <span className="font-semibold">{t("preview.event")}</span>
        <span className="text-muted-foreground">
          {formatDateRange("2027-07-12", "2027-07-18", { shouldShowYear: true })}
        </span>
      </div>
      <Sticker
        label={t("preview.confirmed")}
        tilt="illustration"
        isAnimated={shouldAssemble}
        className="absolute top-[69%] left-[43%] -translate-1/2 lg:top-[78%] lg:left-[38%]"
      />
    </div>
  )
}
