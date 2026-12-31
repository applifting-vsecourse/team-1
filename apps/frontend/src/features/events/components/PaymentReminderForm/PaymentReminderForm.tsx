import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { BellRing } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import type { OrganizerEvent } from "@/features/events/api/events"
import {
  automaticReminderPreviewQueryOptions,
  setAutomaticPaymentReminder,
  type AutomaticReminderPreview,
} from "@/features/events/api/paymentReminder"

import { ConfirmAutomaticDialog } from "./ConfirmAutomaticDialog"

// Figma (Design system v2): Nastavení akce, Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-225767 (360 px: 28331-226022); dialog: 28331-227059 (360 px: 28331-227088)
export function PaymentReminderForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [isDraftEnabled, setIsDraftEnabled] = useState<boolean | null>(null)
  const [preview, setPreview] = useState<AutomaticReminderPreview | null>(null)
  const isEnabled = isDraftEnabled ?? event.automaticPaymentReminder
  const isDirty = isEnabled !== event.automaticPaymentReminder

  const save = useMutation({
    mutationFn: (isOn: boolean) => setAutomaticPaymentReminder(event.id, isOn),
    onSuccess: async ({ sent }, isOn) => {
      // The draft is kept until the saved value is back: dropping it first showed the old value
      // for the moment the event was being reloaded and the switch flipped back and forth.
      await queryClient.invalidateQueries({ queryKey: eventKeys.all() })
      setPreview(null)
      setIsDraftEnabled(null)
      notify.success(
        t(isOn ? "paymentReminder.onTitle" : "paymentReminder.offTitle"),
        isOn && sent > 0 ? t("paymentReminder.onSent", { count: sent }) : undefined,
      )
    },
  })
  // Switching on asks first how many applications get the reminder at once, when any would.
  const check = useMutation({
    mutationFn: () => queryClient.fetchQuery(automaticReminderPreviewQueryOptions(event.id)),
    onSuccess: (result) => (result.rows.length > 0 ? setPreview(result) : save.mutate(true)),
  })
  const isBusy = save.isPending || check.isPending
  const submit = () => (isEnabled ? check.mutate() : save.mutate(false))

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
            onCheckedChange={(isChecked) => {
              if (isBusy) return
              setIsDraftEnabled(isChecked === event.automaticPaymentReminder ? null : isChecked)
              save.reset()
              check.reset()
            }}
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
              onClick={() => {
                setIsDraftEnabled(null)
                save.reset()
                check.reset()
              }}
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
