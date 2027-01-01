import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import {
  STEPS,
  type RegistrationStep,
} from "@/features/auth/components/RegistrationLayout/constants"

/**
 * Three fixed dots under the card (Cal.com onboarding): the steps done are ink dots, the current
 * one an elongated ink dot, the steps ahead grey.
 */
export function StepDots({ step }: { step: RegistrationStep }) {
  const { t } = useTranslation("auth")
  const current = STEPS.indexOf(step)
  return (
    <div
      role="img"
      aria-label={t("registration.step", { step: current + 1, total: STEPS.length })}
      className="flex items-center gap-2"
    >
      {STEPS.map((item, index) => (
        <span
          key={item}
          data-state={index < current ? "done" : index === current ? "current" : "waiting"}
          className={cn(
            "h-1.5 rounded-full",
            index === current ? "w-4" : "w-1.5",
            index <= current ? "bg-foreground" : "bg-border",
          )}
        />
      ))}
    </div>
  )
}
