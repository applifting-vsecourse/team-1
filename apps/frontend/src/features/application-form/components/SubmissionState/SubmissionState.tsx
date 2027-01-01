import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { STATES } from "@/features/application-form/components/SubmissionState/constants"

// Figma (Design system v2): Togena / Registration / Submission state · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27437-3711
export function SubmissionState({
  status,
  isTextShown,
}: {
  status: keyof typeof STATES
  /** The confirmed state tells the applicant to pay, which is wrong once nothing is left to pay. */
  isTextShown: boolean
}) {
  const { t } = useTranslation("applicationForm")
  const { key, surface, mark, Icon } = STATES[status]
  return (
    <section className={cn("flex flex-col items-center gap-3 rounded-lg p-4 text-center", surface)}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", mark)}>
        <Icon
          aria-hidden
          className="size-5"
        />
      </span>
      <div className="flex max-w-140 min-w-0 flex-col gap-1">
        <h2 className="text-xl font-bold">{t(`confirmation.state.${key}.title`)}</h2>
        {isTextShown ? <p>{t(`confirmation.state.${key}.text`)}</p> : null}
      </div>
    </section>
  )
}
