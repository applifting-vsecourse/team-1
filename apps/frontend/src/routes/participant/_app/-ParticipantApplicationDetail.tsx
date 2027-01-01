import type { ReactNode } from "react"
import { useIsMutating } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ownHealthQueryOptions } from "@/features/health/api/health"
import { ParticipantHealthForm } from "@/features/health/components/ParticipantHealthForm"
import { useDeclineHealthRestriction } from "@/features/health/hooks/useDeclineHealthRestriction"
import { ownMealsQueryOptions } from "@/features/meals/api/meals"
import { ParticipantMeals } from "@/features/meals/components/ParticipantMeals/ParticipantMeals"
import { useDeclineMealRestriction } from "@/features/meals/hooks/useDeclineMealRestriction"
import { ApplicationDetail } from "@/features/participant/components/ApplicationDetail"

/** Composes the to-do card with the meals and health feature forms. */
export function ParticipantApplicationDetail({
  applicationId,
  boardEntry,
}: {
  applicationId: string
  boardEntry?: ReactNode
}) {
  const { t } = useTranslation(["participant", "health", "meals"])
  const declineMeals = useDeclineMealRestriction(applicationId)
  const declineHealth = useDeclineHealthRestriction(applicationId)
  const isMealsSaving =
    useIsMutating({ mutationKey: ownMealsQueryOptions(applicationId).queryKey }) > 0
  const isHealthSaving =
    useIsMutating({ mutationKey: ownHealthQueryOptions(applicationId).queryKey }) > 0

  return (
    <ApplicationDetail
      applicationId={applicationId}
      boardEntry={boardEntry}
      restrictionTasks={{
        meals: {
          question: t("detail.tasks.mealsQuestion"),
          enter: t("detail.tasks.enterRestriction"),
          decline: t("meals:own.noRestrictions"),
          onDecline: declineMeals,
          isFormSaving: isMealsSaving,
          renderForm: (close, back) => (
            <ParticipantMeals
              applicationId={applicationId}
              onClose={close}
              onBack={back}
            />
          ),
        },
        health: {
          question: t("detail.tasks.healthQuestion"),
          hint: t("detail.tasks.healthMealsHint"),
          enter: t("detail.tasks.enterRestriction"),
          decline: t("health:noRestriction"),
          onDecline: declineHealth,
          isFormSaving: isHealthSaving,
          renderForm: (close, back) => (
            <ParticipantHealthForm
              applicationId={applicationId}
              onClose={close}
              onBack={back}
            />
          ),
        },
      }}
    />
  )
}
