import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { organizersKeys, removeOrganizer, type Member } from "@/features/organizers/api/organizers"

// Figma (Design system v2): #11 / Odebrat organizátora · potvrzení / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-232563
// Figma (Design system v2): #11 / Odebrat organizátora · potvrzení / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-232672
export function RemoveOrganizerDialog({
  organizationId,
  member,
  onClose,
}: {
  organizationId: string
  member: Member
  onClose: () => void
}) {
  const { t } = useTranslation("organizers")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => removeOrganizer(organizationId, member.userId),
    onSettled: async (_data, error) => {
      await client.invalidateQueries({ queryKey: organizersKeys.list(organizationId) })
      if (!error) onClose()
    },
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="sm:max-w-130">
        <DialogHeader className="gap-5">
          <DialogTitle className="text-xl/7 sm:text-2xl">{t("removeDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("removeDialog.description", { name: member.name, email: member.email })}
          </DialogDescription>
        </DialogHeader>
        {mutation.error ? (
          <Alert variant="destructive">
            <AlertTitle>{mutation.error.message}</AlertTitle>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            className="h-12"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t("removeDialog.cancel")}
          </Button>
          <PendingButton
            variant="destructive"
            size="lg"
            className="h-12"
            isPending={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {t("removeDialog.submit")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
