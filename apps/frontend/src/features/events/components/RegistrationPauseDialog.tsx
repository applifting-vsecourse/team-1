import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { translatedErrorMessage } from "@/lib/api-client"

import { REGISTRATION_PAUSE_NOTE_MAX_LENGTH } from "@/features/events/api/registration-pause"
import { useRegistrationPause } from "@/features/events/hooks/useRegistrationPause"

// Figma: Nastavení · Pozastavit přihlášky? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-238678 (mobile 28331-238753)
export function RegistrationPauseDialog({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const [isOpen, setOpen] = useState(false)
  const [note, setNote] = useState("")
  const noteId = useId()
  const mutation = useRegistrationPause(eventId)

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (mutation.isPending) return
        setOpen(isNextOpen)
        if (!isNextOpen) {
          mutation.reset()
          setNote("")
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="self-start max-sm:w-full"
        >
          {t("registrationPause.pause")}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
        closeButtonDisabled={mutation.isPending}
      >
        <DialogHeader className="min-h-control justify-center">
          <DialogTitle>{t("registrationPause.dialogTitle")}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{t("registrationPause.dialogBody")}</DialogDescription>
        <div className="flex flex-col gap-2">
          <Label htmlFor={noteId}>{t("registrationPause.noteLabel")}</Label>
          <Textarea
            id={noteId}
            aria-describedby={noteId + "-hint"}
            value={note}
            maxLength={REGISTRATION_PAUSE_NOTE_MAX_LENGTH}
            disabled={mutation.isPending}
            onChange={(event) => setNote(event.target.value)}
          />
          <p
            id={noteId + "-hint"}
            className="text-sm text-muted-foreground"
          >
            {t("registrationPause.noteHint")}
          </p>
        </div>
        {mutation.error && (
          <Alert variant="destructive">
            <p className="col-start-2">
              {translatedErrorMessage(mutation.error) ?? t("registrationPause.pauseFailed")}
            </p>
          </Alert>
        )}
        <DialogFooter className="[&>button[data-size=lg]]:min-h-12">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
            >
              {t("registration.back")}
            </Button>
          </DialogClose>
          <PendingButton
            type="button"
            isPending={mutation.isPending}
            size="lg"
            onClick={() =>
              mutation.mutate(
                { isPaused: true, note: note.trim() || undefined },
                { onSuccess: () => setOpen(false) },
              )
            }
          >
            {t("registrationPause.pause")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
