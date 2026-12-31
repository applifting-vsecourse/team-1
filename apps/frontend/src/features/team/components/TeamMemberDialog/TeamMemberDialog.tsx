import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { isNetworkError } from "ky"
import { CircleAlert } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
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
import { notify } from "@/lib/notify"

import type { TeamMealOption, TeamMember, TeamTerm } from "@/features/team/api/team"
import {
  createMemberSchema,
  memberDefaults,
  toMemberInput,
  type MemberFormValues,
} from "@/features/team/components/TeamMemberDialog/lib/member-form"
import { TeamMemberFields } from "@/features/team/components/TeamMemberDialog/TeamMemberFields"
import { TeamRoomLockNotice } from "@/features/team/components/TeamRoomLockNotice"
import { useCreateTeamMember, useUpdateTeamMember } from "@/features/team/hooks/useTeamMutations"
import { lockedMemberRooms } from "@/features/team/lib/locked-member-rooms"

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
/** Adds or edits a member; the dialog is mounted only while open, so its form always starts fresh. */
export function TeamMemberDialog({
  eventId,
  terms,
  mealOptions,
  member,
  onClose,
}: TeamMemberDialogProps) {
  const { t } = useTranslation(["team", "common"])
  const schema = useMemo(() => createMemberSchema(t), [t])
  const form = useForm<MemberFormValues>({
    resolver: zodResolver(schema),
    defaultValues: memberDefaults(member, new Set(terms.map(({ id }) => id))),
  })
  const create = useCreateTeamMember(eventId)
  const update = useUpdateTeamMember(eventId, member?.id ?? "")
  const mutation = member ? update : create
  const isPending = mutation.isPending

  const selectedTermIds = useWatch({ control: form.control, name: "termIds" })
  const lockedRooms = (termIds: string[]) =>
    lockedMemberRooms(member?.terms.filter(({ termId }) => !termIds.includes(termId)) ?? [])

  const onSubmit = (values: MemberFormValues) => {
    const input = toMemberInput(values)
    const onSuccess = () => {
      notify.success(member ? t("toast.saved") : t("toast.added"))
      onClose()
    }
    if (member) {
      const confirmedRoomIds = lockedRooms(values.termIds).map(({ id }) => id)
      update.mutate({ input, confirmedRoomIds }, { onSuccess })
    } else {
      create.mutate(input, { onSuccess })
    }
  }

  const affectedRooms = lockedRooms(selectedTermIds)
  const submitLabel = affectedRooms.length
    ? "form.confirmLockedEdit"
    : member
      ? "form.submitEdit"
      : "form.submitAdd"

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
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <TeamMemberFields
              mealOptions={mealOptions}
              form={form}
              terms={terms}
              isPending={isPending}
            />
            <TeamRoomLockNotice names={affectedRooms.map(({ name }) => name)} />
            {mutation.isError ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>
                  {isNetworkError(mutation.error)
                    ? t("common:state.offline")
                    : mutation.error.message}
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
