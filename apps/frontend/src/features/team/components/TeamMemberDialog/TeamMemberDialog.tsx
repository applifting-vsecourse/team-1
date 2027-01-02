import { isNetworkError } from "ky"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"

import type { TeamMealOption, TeamMember, TeamTerm } from "@/features/team/api/team"
import { useTeamMemberForm } from "@/features/team/components/TeamMemberDialog/hooks/useTeamMemberForm"
import { MEMBER_STEP_COUNT } from "@/features/team/components/TeamMemberDialog/lib/member-steps"
import { TeamMemberDialogActions } from "@/features/team/components/TeamMemberDialog/TeamMemberDialogActions"
import { TeamMemberPersonalFields } from "@/features/team/components/TeamMemberDialog/TeamMemberPersonalFields"
import { TeamMemberStayFields } from "@/features/team/components/TeamMemberDialog/TeamMemberStayFields"
import { TeamRoomLockNotice } from "@/features/team/components/TeamRoomLockNotice"

type TeamMemberDialogProps = {
  eventId: string
  terms: TeamTerm[]
  mealOptions: TeamMealOption[]
  /** The member being edited; without it the dialog adds a new one. */
  member: TeamMember | null
  onClose: () => void
}

// Figma (Design system v2): #1560 Přidat člena · krok 1 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28473-252274 (360 px: 28473-252641), krok 2 · 28473-253622 (28473-254000)
// Figma (Design system v2): #1560 Upravit člena · krok 1 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28473-255003 (360 px: 28473-255357), krok 2 · 28473-255654 (28473-256049), zamčený pokoj · 28473-257030 (28473-257430)
/** Adds or edits a member; the dialog is mounted only while open, so its form always starts fresh. */
export function TeamMemberDialog({
  eventId,
  terms,
  mealOptions,
  member,
  onClose,
}: TeamMemberDialogProps) {
  const { t } = useTranslation(["team", "common"])
  const state = useTeamMemberForm({
    eventId,
    terms,
    member,
    onSaved: onClose,
  })
  const { form, step, error, isPending, canSave, mealsRead } = state
  const personalTitle = t("form.steps.personal")
  const stayTitle = t("form.steps.stay")

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 max-sm:p-5 sm:max-w-130 max-sm:[&_[data-slot=dialog-close]]:right-5"
        closeButtonDisabled={isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">
            {member ? t("form.editTitle") : t("form.addTitle")}
          </DialogTitle>
        </DialogHeader>
        <DialogStep
          step={step}
          total={MEMBER_STEP_COUNT}
          title={step === 1 ? personalTitle : stayTitle}
          navigation={
            member
              ? {
                  titles: [personalTitle, stayTitle],
                  disabled: isPending,
                  onStepChange: (next) => state.setStep(next === 1 ? 1 : 2),
                }
              : undefined
          }
        />
        <Form {...form}>
          <form
            noValidate
            onSubmit={state.submit}
            className="flex flex-col gap-4"
          >
            {step === 1 ? (
              <TeamMemberPersonalFields
                form={form}
                isPending={isPending}
              />
            ) : (
              <TeamMemberStayFields
                form={form}
                terms={terms}
                mealOptions={mealOptions}
                isPending={isPending}
                mealsRead={mealsRead}
              />
            )}
            {step === 1 && mealsRead.error ? (
              // It blocks saving from this step too, so the reason must not wait on the other one.
              <ErrorState
                title={t("form.mealsErrorTitle")}
                error={mealsRead.error}
                onRetry={mealsRead.retry}
              />
            ) : null}
            <TeamRoomLockNotice names={state.affectedRooms.map(({ name }) => name)} />
            {error ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>
                  {isNetworkError(error) ? t("common:state.offline") : error.message}
                </AlertDescription>
              </Alert>
            ) : null}
            <TeamMemberDialogActions
              submitLabel={canSave ? t(state.submitLabel) : t("common:dialogStep.next")}
              isPending={isPending}
              isDisabled={mealsRead.isMissing}
              onCancel={onClose}
              onBack={!member && step === 2 ? state.goBack : undefined}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
