import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount } from "@/lib/amount"
import { translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { RefreshAfterWrite } from "@/features/event-overview/components/RefreshAfterWrite"
import { useRetainedRefundForm } from "@/features/event-overview/hooks/useRetainedRefundForm"

/** One refund of a cancelled term: the overpayment goes first, the rest lowers the kept income. */
// Figma (Design system v2): Dialog · Vratka z přeplatku i ponechané částky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-91512 (360 px: 28384-92064)
// Figma (Design system v2): Dialog · Zapsat vratku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28125-29042 (chyba: 28132-31991)
export function RetainedRefundDialog({
  application,
  term,
  onClose,
}: {
  application: PaymentApplication
  term: PaymentTerm
  onClose: () => void
}) {
  const { t } = useTranslation(["economics", "eventOverview", "common"])
  const language = currentLanguage()
  const {
    form,
    submit,
    split,
    isAwaitingSplit,
    limitMessage,
    hasLimitMoved,
    isOutdated,
    previewProblem,
    error,
    forgetError,
    isUncertain,
    isPending,
  } = useRetainedRefundForm({
    application,
    term,
    onSaved: onClose,
  })

  const limitId = useId()
  const [refreshError, setRefreshError] = useState<string>()

  // Once previewed, every amount comes from the preview: `term` is as it was on opening.
  const overpaymentCzk = split?.overpaymentCzk ?? term.refundableCzk
  const retainedCzk = split?.retainedCzk ?? term.retainedCzk

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent className="gap-4 sm:max-w-160">
        <DialogTitle className="text-2xl/8">{t("cancellationFee.refundTitle")}</DialogTitle>
        <DialogDescription className="text-base text-foreground">
          {/* The split line repeats both amounts, so the context drops them once it shows. */}
          {/* The amounts read on opening are not repeated once they can no longer be trusted. */}
          {isUncertain || hasLimitMoved || previewProblem || error || (!split && isOutdated)
            ? termLine(term)
            : overpaymentCzk === 0
              ? t("cancellationFee.contextKept", {
                  term: termLine(term),
                  amount: formatCzk(retainedCzk),
                })
              : split
                ? termLine(term)
                : t("cancellationFee.contextBoth", {
                    term: termLine(term),
                    overpayment: formatCzk(overpaymentCzk),
                    kept: formatCzk(retainedCzk),
                  })}
        </DialogDescription>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            <fieldset
              inert={isPending || isUncertain}
              className="flex min-w-0 flex-col gap-4"
            >
              <FormField
                control={form.control}
                name="amount"
                render={({ field, fieldState }) => {
                  // The schema's error comes first.
                  const limit = fieldState.error ? null : limitMessage
                  return (
                    <FormItem>
                      <FormLabel data-error={Boolean(fieldState.error ?? limit)}>
                        {t("cancellationFee.refundLabel")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) => {
                            forgetError()
                            field.onChange(event)
                          }}
                          onBlur={() => {
                            field.onChange(groupAmount(field.value, language))
                            field.onBlur()
                          }}
                          aria-required
                          autoComplete="off"
                          inputMode="numeric"
                          className="h-12 py-0"
                          {...(limit ? { "aria-invalid": true, "aria-describedby": limitId } : {})}
                        />
                      </FormControl>
                      <FormMessage {...(limit ? { id: limitId, children: limit } : {})} />
                    </FormItem>
                  )
                }}
              />
            </fieldset>
            {split ? (
              <p
                aria-live="polite"
                className={overpaymentCzk > 0 ? undefined : "text-sm text-muted-foreground"}
              >
                {overpaymentCzk > 0
                  ? t("cancellationFee.refundSplit", {
                      overpaymentFrom: formatCzk(overpaymentCzk),
                      overpaymentTo: formatCzk(split.overpaymentAfterCzk),
                      keptFrom: formatCzk(retainedCzk),
                      keptTo: formatCzk(split.retainedAfterCzk),
                    })
                  : t("cancellationFee.keptAfter", {
                      amount: formatCzk(split.retainedAfterCzk),
                    })}
              </p>
            ) : null}
            {previewProblem ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {previewProblem.message ?? t("cancellationFee.previewFailed")}
                </AlertTitle>
                {previewProblem.retry ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2 w-fit"
                    onClick={previewProblem.retry}
                  >
                    {t("common:state.retry")}
                  </Button>
                ) : null}
              </Alert>
            ) : null}
            {isUncertain ? (
              <Alert variant="destructive">
                <AlertTitle>{t("eventOverview:payment.uncertainRecord")}</AlertTitle>
                {refreshError ? <AlertDescription>{refreshError}</AlertDescription> : null}
              </Alert>
            ) : null}
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(error) ?? t("cancellationFee.refundFailed")}
                </AlertTitle>
              </Alert>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-1 [&>button]:min-h-12">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="xl"
                  className="px-5"
                  disabled={isPending}
                >
                  {t("cancellationFee.back")}
                </Button>
              </DialogClose>
              {isUncertain ? (
                <RefreshAfterWrite
                  label={t("eventOverview:payment.refreshOverview")}
                  onRefreshed={onClose}
                  onError={setRefreshError}
                />
              ) : (
                <PendingButton
                  type="submit"
                  size="xl"
                  className="px-5"
                  isPending={isPending}
                  disabled={isAwaitingSplit}
                >
                  {t("cancellationFee.refundTitle")}
                </PendingButton>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
