import { useTranslation } from "react-i18next"

import ConfirmedIllustration from "@/assets/illustrations/confirmed.svg?react"
import WaitingIllustration from "@/assets/illustrations/waiting.svg?react"
import { Sticker } from "@/components/atoms/Sticker"

/** Decoration only: the state is always in the text next to it. */
// Figma (Design system v2): Oslava · M31 + M32 in 15314-2; Ilustrace · Čekání (statická) in 15751-1267
export function Celebration({ hasConfirmedTerm }: { hasConfirmedTerm: boolean }) {
  const { t } = useTranslation("applicationForm")
  if (!hasConfirmedTerm) {
    return <WaitingIllustration className="h-auto w-40 shrink-0 sm:w-50" />
  }
  return (
    <div
      aria-hidden
      className="brand-assemble relative w-40 shrink-0 sm:w-50"
    >
      <ConfirmedIllustration className="h-auto w-full" />
      <Sticker
        label={t("confirmation.sticker")}
        isAnimated
        className="absolute top-[68%] left-[36%]"
      />
    </div>
  )
}
