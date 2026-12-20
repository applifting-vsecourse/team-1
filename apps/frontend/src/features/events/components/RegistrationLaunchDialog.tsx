import { useState } from "react"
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
import { translatedErrorMessage } from "@/lib/api-client"

import { useRegistrationLaunch } from "@/features/events/hooks/useRegistrationLaunch"

// Figma: Spustit nyní · potvrzení ·
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-18499
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-18969
export function RegistrationLaunchDialog({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const [isOpen, setOpen] = useState(false)
  const mutation = useRegistrationLaunch(eventId)

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (mutation.isPending) return
        setOpen(isNextOpen)
        if (!isNextOpen) mutation.reset()
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="lg"
        >
          {t("registration.launchNow")}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-2xl"
        closeButtonDisabled={mutation.isPending}
      >
        <DialogHeader>
          <DialogTitle>{t("registration.confirmTitle")}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{t("registration.confirmBody")}</DialogDescription>
        {mutation.error && (
          <Alert variant="destructive">
            <p className="col-start-2">
              {translatedErrorMessage(mutation.error) ?? t("registration.saveFailed")}
            </p>
          </Alert>
        )}
        <DialogFooter>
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
            isPending={mutation.isPending}
            size="lg"
            onClick={() =>
              mutation.mutate({ launchNow: true }, { onSuccess: () => setOpen(false) })
            }
          >
            {t("registration.confirmAction")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
