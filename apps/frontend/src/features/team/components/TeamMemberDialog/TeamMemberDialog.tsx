import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { teamMemberMealsQueryOptions } from "@/features/team/api/team"
import {
  TeamMemberFormDialog,
  type TeamMemberDialogProps,
} from "@/features/team/components/TeamMemberDialog/TeamMemberFormDialog"

/**
 * Adds or edits a member. The restrictions of an edited member are read on opening: that is when the
 * organizer actually sees them, so it is what the audit log records.
 */
export function TeamMemberDialog(props: TeamMemberDialogProps) {
  const { t } = useTranslation("team")
  const { eventId, member, onClose } = props
  const hasMeals = Boolean(member?.hasMealRestriction)
  const meals = useQuery({
    ...teamMemberMealsQueryOptions(eventId, member?.id ?? ""),
    enabled: hasMeals,
  })
  if (!hasMeals) return <TeamMemberFormDialog {...props} />
  if (meals.data) {
    return (
      <TeamMemberFormDialog
        {...props}
        meals={meals.data}
      />
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent className="gap-4 p-4 max-sm:px-3 sm:max-w-130 sm:p-6">
        <DialogHeader>
          <DialogTitle>{t("form.editTitle")}</DialogTitle>
        </DialogHeader>
        {meals.error ? (
          <ErrorState
            title={t("form.mealsErrorTitle")}
            error={meals.error}
            onRetry={() => void meals.refetch()}
          />
        ) : (
          <LoadingState />
        )}
      </DialogContent>
    </Dialog>
  )
}
