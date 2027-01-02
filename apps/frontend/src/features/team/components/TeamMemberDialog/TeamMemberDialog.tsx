import { isNetworkError } from "ky"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"

import type { TeamMealOption, TeamMember, TeamTerm } from "@/features/team/api/team"
import { useMemberMeals } from "@/features/team/components/TeamMemberDialog/hooks/useMemberMeals"
import { useTeamMemberForm } from "@/features/team/components/TeamMemberDialog/hooks/useTeamMemberForm"
import { TeamMemberFields } from "@/features/team/components/TeamMemberDialog/TeamMemberFields"
import { TeamRoomLockNotice } from "@/features/team/components/TeamRoomLockNotice"

type TeamMemberDialogProps = {
  eventId: string
  terms: TeamTerm[]
  mealOptions: TeamMealOption[]
  /** The member being edited; without it the dialog adds a new one. */
  member: TeamMember | null
  onClose: () => void
}

// Figma (Design system v2): Přidat člena · Návrhy funkce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-32083 (mobile 28319-32545)
// Figma (Design system v2): Přidat člena · Chyba validace · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-32840 (mobile 28319-33265)
/** Adds or edits a member; mounted only while open, so the form always starts fresh. */
export function TeamMemberDialog({
  eventId,
  terms,
  mealOptions,
  member,
  onClose,
}: TeamMemberDialogProps) {
  const { t } = useTranslation(["team", "common"])
  // The restrictions are read after the dialog opens, and the form stays mounted meanwhile: whatever the
  // organizer typed is not lost when they arrive.
  const mealsRead = useMemberMeals(eventId, member)
  const { form, submit, error, isPending, affectedRooms, submitLabel } = useTeamMemberForm({
    eventId,
    terms,
    member,
    meals: mealsRead.meals,
    onSaved: onClose,
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 p-4 max-sm:px-3 sm:max-w-130 sm:p-6"
        closeButtonDisabled={isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>{member ? t("form.editTitle") : t("form.addTitle")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={submit}
            className="flex flex-col gap-4"
          >
            <TeamMemberFields
              mealOptions={mealOptions}
              form={form}
              terms={terms}
              isPending={isPending}
              mealsRead={mealsRead}
            />
            <TeamRoomLockNotice names={affectedRooms.map(({ name }) => name)} />
            {error ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>
                  {isNetworkError(error) ? t("common:state.offline") : error.message}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isPending}
                onClick={onClose}
              >
                {t("form.cancel")}
              </Button>
              <PendingButton
                type="submit"
                size="lg"
                isPending={isPending}
                disabled={mealsRead.isMissing}
              >
                {isPending ? t("form.saving") : t(submitLabel)}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
