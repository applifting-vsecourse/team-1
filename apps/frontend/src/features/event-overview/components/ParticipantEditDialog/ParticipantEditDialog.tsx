import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { useParticipantEdit } from "@/features/event-overview/components/ParticipantEditDialog/hooks/useParticipantEdit"
import type { EditedParticipant } from "@/features/event-overview/components/ParticipantEditDialog/lib/participant-edit"
import { ParticipantEditFields } from "@/features/event-overview/components/ParticipantEditDialog/ParticipantEditFields"

type ParticipantEditDialogProps = {
  application: EditedParticipant
  onClose: () => void
}

/**
 * An organizer edits the participant's details in a dialog: name, date of birth,
 * phone and the request for individual accommodation. Gender and the application's e-mail are
 * shown as text because they can't change. Validated here and again by the server; the error of
 * the server stays in the dialog, the saved change shows up in the detail and the history.
 */
export function ParticipantEditDialog({ application, onClose }: ParticipantEditDialogProps) {
  const { t } = useTranslation("eventOverview")
  const { form, submit, isPending, error } = useParticipantEdit(application, onClose)

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-5 overflow-y-auto sm:max-w-160"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-xl tracking-tight md:text-2xl">
            {t("editDetails.title")}
          </DialogTitle>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-5"
        >
          {error ? (
            <Alert variant="destructive">
              <AlertTitle className="line-clamp-none">{t("editDetails.saveError")}</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          ) : null}
          <ParticipantEditFields form={form} />
          <dl className="grid gap-3 rounded-md bg-muted p-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t("editDetails.gender")}</dt>
              <dd>
                {t(application.gender === "FEMALE" ? "manual.genderFemale" : "manual.genderMale")}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t("editDetails.email")}</dt>
              <dd className="break-words">{application.email}</dd>
            </div>
          </dl>
          <DialogFooter className="sm:[&>*]:flex-1">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending}
              onClick={onClose}
            >
              {t("editDetails.cancel")}
            </Button>
            <PendingButton
              isPending={isPending}
              type="submit"
              size="lg"
            >
              {t(isPending ? "editDetails.saving" : "editDetails.save")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
