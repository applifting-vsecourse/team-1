import { ListChecks } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { RadioGroup } from "@/components/ui/radio-group"

import { evaluationModeSchema, type EvaluationMode } from "@/features/events/api/events"
import { useEvaluationModeChoice } from "@/features/events/components/EvaluationModeCard/hooks/useEvaluationModeChoice"

import { EVALUATION_MODES } from "./constants"
import { EvaluationModeOption } from "./EvaluationModeOption"

// `saved` is null while the organizer has not chosen the mode yet: nothing is preselected.
export function ChooseMode({ eventId, saved }: { eventId: string; saved: EvaluationMode | null }) {
  const { t } = useTranslation("events")
  const { mode, setMode, mutation, discard } = useEvaluationModeChoice(eventId, saved)

  return (
    <SettingsCard
      icon={ListChecks}
      title={t("evaluationMode.title")}
      description={t("evaluationMode.description")}
    >
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (mode) mutation.mutate(mode)
        }}
      >
        <RadioGroup
          aria-label={t("evaluationMode.legend")}
          value={mode ?? ""}
          onValueChange={(value) => setMode(evaluationModeSchema.parse(value))}
          disabled={mutation.isPending}
          className="grid gap-4"
        >
          {EVALUATION_MODES.map((value) => (
            <EvaluationModeOption
              key={value}
              value={value}
            />
          ))}
        </RadioGroup>
        <p className="mt-auto text-sm text-muted-foreground">
          {t("evaluationMode.afterOpenLocked")}
        </p>
        {mutation.isError ? (
          <ErrorState
            title={t("evaluationMode.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <PendingButton
            isPending={mutation.isPending}
            type="submit"
            size="lg"
            className="sm:flex-1"
            disabled={mode === null}
          >
            {t("evaluationMode.save")}
          </PendingButton>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="sm:flex-1"
            disabled={mutation.isPending}
            onClick={discard}
          >
            {t("evaluationMode.discard")}
          </Button>
        </div>
      </form>
    </SettingsCard>
  )
}
