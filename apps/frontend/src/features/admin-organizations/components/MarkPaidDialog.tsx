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

/** Confirms the last step of the settlement: there is no way back from Paid. */
export function MarkPaidDialog({
  event,
  onClose,
}: {
  event: OrganizationEvent
  onClose: () => void
}) {
  const { t } = useTranslation("adminOrganizations")
  const mutation = useEventBillingStep("paid", onClose)

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="sm:max-w-130">
        <DialogHeader className="gap-5">
          <DialogTitle className="text-xl/7 sm:text-2xl">
            {t("billing.paidDialog.title")}
          </DialogTitle>
          <DialogDescription className="sr-only">{event.name}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <p className="font-semibold wrap-anywhere">{event.name}</p>
          {event.billing?.totalCzk != null ? <p>{formatCzk(event.billing.totalCzk)}</p> : null}
          <p>{t("billing.paidDialog.note")}</p>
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
            {t("billing.paidDialog.cancel")}
          </Button>
          <PendingButton
            type="button"
            size="lg"
            className="h-12"
            isPending={mutation.isPending}
            onClick={() => mutation.mutate(event.eventId)}
          >
            {t("billing.paidDialog.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
