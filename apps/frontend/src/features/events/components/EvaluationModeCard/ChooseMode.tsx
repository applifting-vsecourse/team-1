import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Info, ListChecks } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"
import { cn } from "@/lib/utils"

import {
  evaluationModeSchema,
  setEvaluationMode,
  type EvaluationMode,
} from "@/features/events/api/events"

import { EVALUATION_MODES } from "./constants"

// `saved` is null while the organizer has not chosen the mode yet: nothing is preselected.
export function ChooseMode({ eventId, saved }: { eventId: string; saved: EvaluationMode | null }) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<EvaluationMode | null>(saved)
  const mutation = useMutation({
    mutationFn: (chosen: EvaluationMode) => setEvaluationMode(eventId, chosen),
    onSuccess: async (updated) => {
      setMode(updated.evaluationMode)
      notify.success(t("evaluationMode.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })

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
          {EVALUATION_MODES.map((value) => {
            const name = t(`evaluationMode.${value === "AUTOMATIC" ? "automatic" : "manual"}`)
            return (
              <Label
                key={value}
                htmlFor={`evaluation-mode-${value}`}
                className={cn(
                  "cursor-pointer gap-3 rounded-md border border-input bg-card px-4 py-3",
                )}
              >
                <RadioGroupItem
                  id={`evaluation-mode-${value}`}
                  value={value}
                  aria-labelledby={`evaluation-mode-${value}-label`}
                />
                <span id={`evaluation-mode-${value}-label`}>{name}</span>
                {/* A popover, not a tooltip: it opens on tap and on Enter / Space too. */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("evaluationMode.infoLabel", { mode: name })}
                    >
                      <Info />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="text-sm">
                    {t(`evaluationMode.${value === "AUTOMATIC" ? "automaticHint" : "manualHint"}`)}
                  </PopoverContent>
                </Popover>
              </Label>
            )
          })}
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
            onClick={() => {
              setMode(saved)
              mutation.reset()
            }}
          >
            {t("evaluationMode.discard")}
          </Button>
        </div>
      </form>
    </SettingsCard>
  )
}
