import { useState } from "react"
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
import { Form } from "@/components/ui/form"
import { translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { RefundAmountField } from "@/features/event-overview/components/cancellation-fee/RefundAmountField"
import { RefundSplitLine } from "@/features/event-overview/components/cancellation-fee/RefundSplitLine"
import { RefreshAfterWrite } from "@/features/event-overview/components/RefreshAfterWrite"
import { useRetainedRefundForm } from "@/features/event-overview/hooks/useRetainedRefundForm"

/** One refund of a cancelled term: the overpayment goes first, the rest lowers the kept income. */
// Figma (Design system v2): Dialog · Vratka z přeplatku i ponechané částky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-91512 (360 px: 28384-92064)
// Figma (Design system v2): Dialog · Zapsat vratku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28125-29042 (chyba: 28132-31991)
export function RetainedRefundDialog({
  application,
  term,
  isFromList,
  onClose,
  onRecorded,
  onCloseAutoFocus,
}: {
  application: PaymentApplication
  term: PaymentTerm
  /** Opened from a list row, so the title has to say whose refund it is. */
  isFromList?: boolean
  onClose: () => void
  onRecorded?: () => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "eventOverview", "common"])
  const {
    form,
    submit,
    split,
    isAwaitingSplit,
    limitMessage,
    balances,
    previewProblem,
    error,
    forgetError,
    isUncertain,
    isPending,
  } = useRetainedRefundForm({
    application,
    term,
    onSaved: () => {
      onRecorded?.()
      onClose()
    },
  })

  const [refreshError, setRefreshError] = useState<string>()

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-160"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-2xl/8">
          {isFromList
            ? t("eventOverview:payment.refundFor", {
                name: `${application.firstName} ${application.lastName}`,
              })
            : t("cancellationFee.refundTitle")}
        </DialogTitle>
        <DialogDescription className="text-base text-foreground">
          {!balances
            ? termLine(term)
            : balances.overpaymentCzk === 0
              ? t("cancellationFee.contextKept", {
                  term: termLine(term),
                  amount: formatCzk(balances.retainedCzk),
                })
              : t("cancellationFee.contextBoth", {
                  term: termLine(term),
                  overpayment: formatCzk(balances.overpaymentCzk),
                  kept: formatCzk(balances.retainedCzk),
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
              <RefundAmountField
                control={form.control}
                limitMessage={limitMessage}
                onEdit={forgetError}
              />
            </fieldset>
            {split ? <RefundSplitLine split={split} /> : null}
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
