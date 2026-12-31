import { BellRing } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

import type { OrganizerEvent } from "@/features/events/api/events"
import { usePaymentReminder } from "@/features/events/components/PaymentReminderForm/hooks/usePaymentReminder"

import { ConfirmAutomaticDialog } from "./ConfirmAutomaticDialog"

// Figma (Design system v2): Nastavení akce, Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-225767 (360 px: 28331-226022); dialog: 28331-227059 (360 px: 28331-227088)
export function PaymentReminderForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const { isEnabled, isDirty, isBusy, preview, setPreview, save, check, submit, change, revert } =
    usePaymentReminder(event)

  return (
    <SettingsCard
      icon={BellRing}
      title={t("paymentReminder.title")}
      description={t("paymentReminder.description")}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <Switch
            id="automatic-payment-reminder"
            checked={isEnabled}
            aria-busy={isBusy}
            // Not `disabled`: the kit recolours a disabled switch, and it must not change colour
            // while saving. A click during the save is simply ignored.
            onCheckedChange={change}
          />
          <Label
            htmlFor="automatic-payment-reminder"
            className="min-w-0 text-base leading-6 font-normal"
          >
            {t("paymentReminder.enable")}
          </Label>
        </div>
        <p className="text-sm text-muted-foreground">{t("paymentReminder.hint")}</p>
        {save.isError || check.isError ? (
          <ErrorState
            title={t("paymentReminder.saveFailed")}
            error={(save.error ?? check.error)!}
          />
        ) : null}
        {isDirty ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={save.isPending || check.isPending}
              onClick={revert}
            >
              {t("paymentReminder.revert")}
            </Button>
            <PendingButton
              isPending={check.isPending || (save.isPending && preview === null)}
              type="button"
              size="lg"
              onClick={submit}
            >
              {t("paymentReminder.save")}
            </PendingButton>
          </div>
        ) : null}
      </div>
      {preview ? (
        <ConfirmAutomaticDialog
          preview={preview}
          isPending={save.isPending}
          onCancel={() => setPreview(null)}
          onConfirm={() => save.mutate(true)}
        />
      ) : null}
    </SettingsCard>
  )
}
