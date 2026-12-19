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

const isPaymentPeriod = (value: string) =>
  /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 60

// No Figma frame for this field; it follows the other cards of the event settings.
export function PaymentPeriodForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  // An untouched field follows server refetches; only an edit has a local draft.
  const [draft, setDraft] = useState<string | null>(null)
  const [hasAttempted, setHasAttempted] = useState(false)
  const days = draft ?? String(event.paymentPeriodDays)
  const isDirty = days !== String(event.paymentPeriodDays)
  const isInvalid = hasAttempted && !isPaymentPeriod(days)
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
    if (isPaymentPeriod(days) && isDirty) mutation.mutate(Number(days))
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
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            step={1}
            value={days}
            disabled={mutation.isPending}
            onChange={(e) => {
              setDraft(e.target.value)
              mutation.reset()
            }}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? "payment-period-error" : undefined}
          />
          {isInvalid ? (
            <p
              id="payment-period-error"
              className="text-sm text-destructive"
            >
              {t("paymentPeriod.invalid")}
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
        {isDirty || isInvalid ? (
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
