import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { BellRing, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"
import { termLine } from "@/lib/term-label"

import type { OrganizerEvent } from "@/features/events/api/events"
import {
  automaticReminderPreviewQueryOptions,
  setAutomaticPaymentReminder,
  type AutomaticReminderPreview,
} from "@/features/events/api/paymentReminder"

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

function ConfirmAutomaticDialog({
  preview,
  isPending,
  onCancel,
  onConfirm,
}: {
  preview: AutomaticReminderPreview
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onCancel()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-160"
      >
        <DialogHeader className="flex-row items-start gap-4 text-left">
          <DialogTitle className="flex-1 text-2xl tracking-tight">
            {t("paymentReminder.dialogTitle")}
          </DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            className="size-control shrink-0"
            aria-label={t("paymentReminder.close")}
            disabled={isPending}
            onClick={() => onCancel()}
          >
            <X aria-hidden="true" />
          </Button>
        </DialogHeader>
        <p>{t("paymentReminder.dialogBody", { count: preview.applications })}</p>
        <p className="rounded-md bg-status-success-bg px-4 py-3 text-sm">
          {t("paymentReminder.dialogSummary", {
            count: preview.applications,
            debt: formatCzk(preview.rows.reduce((sum, row) => sum + row.owedCzk, 0)),
          })}
        </p>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{t("paymentReminder.recipients")}</p>
          <ul className="flex max-h-60 flex-col overflow-y-auto">
            {preview.rows.map((row) => (
              <li
                key={row.applicationTermId}
                className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0"
              >
                <span>
                  {row.firstName} {row.lastName}
                  <span className="block text-sm text-muted-foreground">
                    {termLine({
                      name: row.termName,
                      startsOn: row.startsOn,
                      endsOn: row.endsOn,
                    })}
                  </span>
                </span>
                <span className="tabular-nums">{formatCzk(row.owedCzk)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted-foreground">{t("paymentReminder.dialogNote")}</p>
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={isPending}
            onClick={() => onCancel()}
          >
            {t("paymentReminder.cancel")}
          </Button>
          <PendingButton
            isPending={isPending}
            size="lg"
            className="h-12 md:min-w-40"
            onClick={() => onConfirm()}
          >
            {t("paymentReminder.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
