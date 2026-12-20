import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { notify } from "@/lib/notify"

import { inviteOrganizer, organizersKeys } from "@/features/organizers/api/organizers"

// Figma (Design system v2): #11 / Pozvat organizátora · dialog / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-232165
// Figma (Design system v2): #11 / Pozvat organizátora · dialog / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-232278
// Figma (Design system v2): #11 / Pozvat organizátora · chyba: e-mail už má účet / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-232360
// Figma (Design system v2): #11 / Pozvat organizátora · chyba: e-mail už má účet / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-232477
export function InviteOrganizerDialog({
  organizationId,
  onClose,
}: {
  organizationId: string
  onClose: () => void
}) {
  const { t } = useTranslation("organizers")
  const { t: tAuth } = useTranslation("auth")
  const client = useQueryClient()
  const [email, setEmail] = useState("")
  const [isInvalid, setIsInvalid] = useState(false)
  const mutation = useMutation({
    mutationFn: (address: string) => inviteOrganizer(organizationId, address),
    onSuccess: async (invitation) => {
      await client.invalidateQueries({ queryKey: organizersKeys.list(organizationId) })
      notify.success(t("dialog.sent"), invitation.email)
      onClose()
    },
  })
  const error = isInvalid ? tAuth("registration.emailInvalidExample") : mutation.error?.message

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const address = email.trim()
    const isAddress = z.string().email().safeParse(address).success
    setIsInvalid(!isAddress)
    if (isAddress && !mutation.isPending) mutation.mutate(address)
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="sm:max-w-130">
        <DialogHeader className="gap-5">
          <DialogTitle className="text-xl/7 sm:text-2xl">{t("dialog.title")}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={submit}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-email">{t("dialog.email")}</Label>
            <Input
              id="invite-email"
              type="email"
              autoComplete="off"
              // Not disabled: that would drop the focus. Editing mid-send would reset the request.
              readOnly={mutation.isPending}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setIsInvalid(false)
                mutation.reset()
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "invite-email-error" : undefined}
            />
            {error ? (
              <p
                id="invite-email-error"
                role="alert"
                className="text-sm text-field-error"
              >
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-12"
              disabled={mutation.isPending}
              onClick={onClose}
            >
              {t("dialog.cancel")}
            </Button>
            <PendingButton
              type="submit"
              size="lg"
              className="h-12"
              isPending={mutation.isPending}
            >
              {t("dialog.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
