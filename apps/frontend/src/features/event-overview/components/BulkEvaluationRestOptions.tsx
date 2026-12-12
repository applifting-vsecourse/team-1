import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import type {
  BulkEvaluationPreview,
  BulkEvaluationRestChoice,
} from "@/features/event-overview/api/bulkEvaluation"

const choices = [
  ["WAITLIST", "bulkDecision.waitlist"],
  ["REJECT", "bulkDecision.reject"],
  ["KEEP", "bulkEvaluation.keep"],
] as const satisfies readonly [BulkEvaluationRestChoice, string][]

// Figma: Vyhodnotit · Nedělat nic · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27201 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27402
export function BulkEvaluationRestOptions({
  rest,
  applications,
  hasConfirmations,
  onChange,
  isDisabled,
  isInvalid,
}: {
  rest: BulkEvaluationRestChoice | undefined
  applications: BulkEvaluationPreview["rest"]["applications"]
  hasConfirmations: boolean
  onChange: (rest: BulkEvaluationRestChoice) => void
  isDisabled: boolean
  isInvalid: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const [firstApplication] = applications
  let consequence: string | undefined
  if (rest === "KEEP") {
    if (!hasConfirmations) {
      consequence = t("bulkEvaluation.keepAll")
    } else if (applications.length === 1 && firstApplication) {
      consequence = t("bulkEvaluation.keepNamed", { name: firstApplication.name })
    } else {
      consequence = t("bulkEvaluation.keepSeveral")
    }
  }
  const questionId = useId()
  const feedbackId = useId()
  return (
    <div className="flex flex-col gap-1">
      <p
        id={questionId}
        className="text-sm font-medium"
      >
        {t("bulkEvaluation.restQuestion")}
      </p>
      <RadioGroup
        value={rest ?? ""}
        onValueChange={(value) => {
          const choice = choices.find(([option]) => option === value)
          if (choice) onChange(choice[0])
        }}
        aria-labelledby={questionId}
        aria-invalid={isInvalid || undefined}
        aria-describedby={isInvalid || consequence ? feedbackId : undefined}
        required
        disabled={isDisabled}
        className="gap-1"
      >
        {choices.map(([option, label]) => (
          <Label
            key={option}
            className="min-h-control gap-3 text-base font-normal first:min-h-10"
            htmlFor={`${questionId}-${option}`}
          >
            <RadioGroupItem
              id={`${questionId}-${option}`}
              value={option}
            />
            {t(label)}
          </Label>
        ))}
      </RadioGroup>
      {isInvalid ? (
        <p
          id={feedbackId}
          role="alert"
          className="text-sm text-field-error"
        >
          {t("bulkEvaluation.restRequired")}
        </p>
      ) : (
        consequence && (
          <p
            id={feedbackId}
            className="text-sm text-muted-foreground"
          >
            {consequence}
          </p>
        )
      )}
    </div>
  )
}
