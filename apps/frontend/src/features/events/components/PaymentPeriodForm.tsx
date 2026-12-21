import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CalendarClock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { setPaymentPeriod, type OrganizerEvent } from "@/features/events/api/events"

const MAX_PAYMENT_PERIOD_DAYS = 2_147_483_647

function paymentPeriodError(value: string) {
  const days = Number(value)
  if (!/^\d+$/.test(value) || days < 1) return "paymentPeriod.invalid"
  if (days > MAX_PAYMENT_PERIOD_DAYS) return "paymentPeriod.tooLarge"
  return null
}

// No Figma frame for this field; it follows the other cards of the event settings.
export function PaymentPeriodForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  // An untouched field follows server refetches; only an edit has a local draft.
  const [draft, setDraft] = useState<string | null>(null)
  const [hasAttempted, setHasAttempted] = useState(false)
  const days = draft ?? String(event.paymentPeriodDays)
  const isDirty = days !== String(event.paymentPeriodDays)
  const validationError = paymentPeriodError(days)
  const fieldError = hasAttempted ? validationError : null
  const mutation = useMutation({
    mutationFn: (value: number) => setPaymentPeriod(event.id, value),
    onSuccess: async () => {
      notify.success(t("paymentPeriod.saved"))
      await queryClient.invalidateQueries({ queryKey: eventKeys.all() })
      setDraft(null)
      setHasAttempted(false)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mutation.isPending) return
    setHasAttempted(true)
    if (!validationError && isDirty) mutation.mutate(Number(days))
  }

  return (
    <SettingsCard
      icon={CalendarClock}
      title={t("paymentPeriod.title")}
      description={t("paymentPeriod.description")}
    >
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={submit}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="payment-period">{t("paymentPeriod.label")}</Label>
          <Input
            id="payment-period"
            // Not type="number": Chromium drops the letter of "2a5" and would save 25.
            inputMode="numeric"
            value={days}
            disabled={mutation.isPending}
            onChange={(e) => {
              setDraft(e.target.value)
              mutation.reset()
            }}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "payment-period-error" : undefined}
          />
          {fieldError ? (
            <p
              id="payment-period-error"
              className="text-sm text-destructive"
            >
              {t(fieldError)}
            </p>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">{t("paymentPeriod.hint")}</p>
        {mutation.isError ? (
          <ErrorState
            title={t("paymentPeriod.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        {isDirty || fieldError ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
              onClick={() => {
                setDraft(null)
                setHasAttempted(false)
                mutation.reset()
              }}
            >
              {t("paymentPeriod.revert")}
            </Button>
            <PendingButton
              isPending={mutation.isPending}
              type="submit"
              size="lg"
            >
              {t("paymentPeriod.save")}
            </PendingButton>
          </div>
        ) : null}
      </form>
    </SettingsCard>
  )
}
