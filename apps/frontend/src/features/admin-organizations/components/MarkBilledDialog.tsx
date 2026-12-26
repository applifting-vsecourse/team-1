import { useTranslation } from "react-i18next"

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
import { formatCzk } from "@/lib/money"

import type { OrganizationEvent } from "@/features/admin-organizations/api/adminOrganizations"
import { useEventBillingStep } from "@/features/admin-organizations/hooks/useEventBilling"

/** Confirms billing: the fee shown here is the one that is stored and never changes (D-368). */
// Figma (Design system v2): Správce · Označit jako vyúčtované · potvrzení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-53134 (360 px: 28405-53479)
export function MarkBilledDialog({
  event,
  onClose,
}: {
  event: OrganizationEvent
  onClose: () => void
}) {
  const { t } = useTranslation("adminOrganizations")
  const mutation = useEventBillingStep("billed", onClose)

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="sm:max-w-130">
        <DialogHeader className="gap-5">
          <DialogTitle className="text-xl/7 sm:text-2xl">{t("billing.dialog.title")}</DialogTitle>
          <DialogDescription className="sr-only">{event.name}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <p className="font-semibold wrap-anywhere">{event.name}</p>
          <p>
            {t("billing.dialog.fee", {
              fee: formatCzk(event.feeCzk),
              participants: event.participants,
              price: formatCzk(event.pricePerParticipantCzk),
            })}
          </p>
          <p>{t("billing.dialog.note")}</p>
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
            {t("billing.dialog.cancel")}
          </Button>
          <PendingButton
            type="button"
            size="lg"
            className="h-12"
            isPending={mutation.isPending}
            onClick={() => mutation.mutate(event.eventId)}
          >
            {t("billing.dialog.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
