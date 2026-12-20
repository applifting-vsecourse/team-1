import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DetailItem } from "@/components/molecules/DetailItem"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatCzk } from "@/lib/money"
import { termDates, termLine, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import {
  paymentPreviewQueryOptions,
  type PaymentApplication,
  type PaymentTerm,
} from "@/features/event-overview/api/payments"
import { PaymentBankMatches } from "@/features/event-overview/components/PaymentBankMatches"
import {
  hasUncertainOutcome,
  RefreshAfterWrite,
} from "@/features/event-overview/components/RefreshAfterWrite"
import { usePaymentBankCandidates } from "@/features/event-overview/hooks/usePaymentBankCandidates"
import { useRecordPayment } from "@/features/event-overview/hooks/useRecordPayment"

type Props = {
  application: PaymentApplication
  onClose: () => void
  onRecorded?: (type: RecordType, termId?: string) => void
  /** Term preselected in the dialog; without it the summary of the application. */
  term?: PaymentTerm
  /** Opens the dialog on the refund of the overpayment instead of on a payment. */
  initialType?: RecordType
  /** Opened from a Payments row: the row decides the type and the title names the person. */
  isFromPayments?: boolean
  /** Where focus goes after the dialog closes; the dialog has no trigger of its own to return to. */
  onCloseAutoFocus?: (event: Event) => void
}

export type RecordType = "payment" | "refund"
const WHOLE_APPLICATION = "all"

/**
 * Record a payment or a refund: a Payment / Refund switch, the term, the amount, the
 * result after saving and Back / Record on the right. A refund is offered only for terms the
 * backend reports an overpayment for (`refundableTermId`, `refundableCzk`) and is limited by it.
 */
// Figma v2: US-111 Zapsat platbu k termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-72082 (360 px: node-id=21524-72479)
// Figma v2: US-111 Vratka není dostupná · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-77365 (360 px: node-id=21524-77723)
export function PaymentEditor({
  application,
  onClose,
  onRecorded,
  term: initialTerm,
  initialType = "payment",
  isFromPayments = false,
  onCloseAutoFocus,
}: Props) {
  const { t } = useTranslation("eventOverview")
  // Opened on a refund: the preselected term, else the one the backend names, is chosen.
  const initialRefundTerm =
    initialType === "refund"
      ? (initialTerm ??
        application.terms.find((candidate) => candidate.termId === application.refundableTermId))
      : undefined
  const [type, setType] = useState<RecordType>(initialRefundTerm ? "refund" : "payment")
  const isRefund = type === "refund"
  const isRefundUnavailable = isRefund && application.refundableTermId === null
  const [termChoice, setTermChoice] = useState(
    initialRefundTerm?.termId ?? initialTerm?.termId ?? WHOLE_APPLICATION,
  )
  // The chosen term; without one the dialog works with the whole application.
  const term = application.terms.find((candidate) => candidate.termId === termChoice)
  const refundTerms = application.terms.filter((candidate) => candidate.refundableCzk > 0)
  // The limit of a refund is the overpayment of the chosen term, computed by the backend.
  const overpayment = isRefund ? (term?.refundableCzk ?? 0) : 0
  // What the dialog settles: one term, or — for a summary payment — the whole application.
  const scope = term
    ? {
        due: term.dueCzk,
        paid: term.paidCzk,
        owed: term.owedCzk,
        payable: Math.max(0, term.owedCzk),
      }
    : {
        due: application.amountDueCzk,
        paid: application.amountPaidCzk,
        // The net balance would let an overpayment of one term reduce the debt of another.
        owed: application.payableCzk > 0 ? application.payableCzk : application.amountOwedCzk,
        payable: application.payableCzk,
      }
  const [amount, setAmount] = useState(String(initialRefundTerm?.refundableCzk ?? ""))
  const [amountMode, setAmountMode] = useState(scope.payable > 0 ? "remaining" : "custom")
  const [isInvalid, setIsInvalid] = useState(false)
  const unspaced = amount.replace(/\s/g, "")
  const normalized = /^\d{1,3}(,\d{3})+$/.test(unspaced) ? unspaced.replace(/,/g, "") : unspaced
  const parsed = normalized === "" ? undefined : Number(normalized)
  // What a summary payment settles: an overpayment of another term does not reduce it.
  const remaining = Math.max(0, scope.payable)
  const isCustomAmount = isRefund || amountMode === "custom" || remaining === 0
  const receipt = isCustomAmount ? parsed : remaining
  const isValid =
    (!isCustomAmount || /^\d+$/.test(normalized)) &&
    receipt !== undefined &&
    Number.isInteger(receipt) &&
    receipt > 0 &&
    receipt <= 2147483647 &&
    (!isRefund || receipt <= overpayment)
  // The text under an invalid amount: over the limit of a refund, or not a positive whole number.
  const isOverLimit =
    isRefund && receipt !== undefined && Number.isInteger(receipt) && receipt > overpayment
  const invalidMessage = t(
    isOverLimit
      ? "payment.refundOverLimit"
      : isRefund
        ? "payment.invalidRefund"
        : "payment.invalidAmount",
    { amount: formatCzk(overpayment) },
  )
  const bankMatches = usePaymentBankCandidates(
    application.id,
    isValid && !isRefund ? receipt : undefined,
    term?.termId,
  )
  const mutation = useRecordPayment({
    applicationId: application.id,
    termId: term?.termId,
    isRefund,
    onBankConflict: () => void bankMatches.refresh(),
    onSaved: () => {
      onRecorded?.(type, term?.termId)
      onClose()
    },
  })

  // Not while saving: the refetch after the write would preview the payment a second time.
  const previewAmount = isValid && !isRefund ? receipt : undefined
  const previewQuery = useQuery({
    ...paymentPreviewQueryOptions(application.id, previewAmount, term?.termId),
    enabled: previewAmount !== undefined && !mutation.isPending,
  })
  // A failed refetch keeps its data: an outdated preview must not be shown.
  const preview =
    previewAmount !== undefined && !previewQuery.isError ? previewQuery.data : undefined
  const isPreviewStale = previewQuery.isPlaceholderData || previewQuery.isFetching
  const previewCzk = (value: number) => (isPreviewStale ? "…" : formatCzk(value))
  const hasOverpayment = preview !== undefined && !isPreviewStale && preview.overpaymentCzk > 0
  const previewValue = preview
    ? previewCzk(hasOverpayment ? preview.overpaymentCzk : preview.debtCzk)
    : ""
  const previewLabelKey = !hasOverpayment
    ? "payment.preview"
    : preview.isOverpaymentIncrease
      ? "payment.overpaidIncreasePreview"
      : "payment.overpaidPreview"

  const name = `${application.firstName} ${application.lastName}`
  const title = isFromPayments
    ? t(isRefund ? "payment.refundFor" : "payment.recordFor", { name })
    : t(isRefund ? "payment.refundTitle" : "payment.record")
  const summaryRows: [string, string][] = [
    [t("payment.editorDue"), formatCzk(scope.due)],
    [t("payment.paidSoFar"), formatCzk(scope.paid)],
    [
      t(
        scope.owed < 0
          ? "payment.overpaid"
          : isFromPayments
            ? "paymentsOverview.debt"
            : "payment.remainingToPay",
      ),
      formatCzk(Math.abs(scope.owed)),
    ],
  ]
  const optionClass = cn(
    "flex min-h-control items-center py-2",
    isFromPayments ? "gap-3" : "gap-2 px-2",
  )
  const radioClass = isFromPayments ? "size-6" : "size-5"
  const isUncertain = hasUncertainOutcome(mutation.error)
  const shouldShowRefundUnavailable =
    isRefundUnavailable && !mutation.isPending && !mutation.isSuccess && !isUncertain
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className={cn(
          "max-h-[calc(100dvh-2rem)] grid-cols-1 gap-4 overflow-y-auto p-6 sm:max-w-160",
          shouldShowRefundUnavailable && "sm:gap-6",
          isFromPayments && "gap-5",
        )}
        onCloseAutoFocus={onCloseAutoFocus}
        {...(isFromPayments && { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle
            className={cn("tracking-tight", isFromPayments ? "text-2xl font-bold" : "text-lg")}
          >
            {title}
          </DialogTitle>
          {isFromPayments ? null : (
            <DialogDescription>
              {name} · {t("payment.applicationCode", { code: application.code })}
            </DialogDescription>
          )}
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (
              isRefundUnavailable ||
              isUncertain ||
              mutation.isPending ||
              bankMatches.isChecking
            ) {
              return
            }
            if (!isValid) {
              setIsInvalid(true)
              return
            }
            mutation.mutate({ amountCzk: receipt, bankMatch: bankMatches.selected })
          }}
        >
          {isFromPayments ? null : (
            <RadioGroup
              value={type}
              disabled={mutation.isPending}
              aria-label={t("payment.typeChoice")}
              className="grid grid-cols-2 gap-4"
              onValueChange={(value) => {
                const next = value as RecordType
                setType(next)
                setIsInvalid(false)
                if (next === "refund") {
                  const first = application.terms.find(
                    (candidate) => candidate.termId === application.refundableTermId,
                  )
                  setTermChoice(first?.termId ?? WHOLE_APPLICATION)
                  setAmount(String(first?.refundableCzk ?? ""))
                } else {
                  setTermChoice(initialTerm?.termId ?? WHOLE_APPLICATION)
                  setAmount("")
                  setAmountMode(scope.payable > 0 ? "remaining" : "custom")
                }
              }}
            >
              <div className="flex min-h-control items-center gap-2 p-2">
                <RadioGroupItem
                  value="payment"
                  id="payment-type-payment"
                  className="size-5"
                />
                <Label htmlFor="payment-type-payment">{t("payment.typePayment")}</Label>
              </div>
              <div className="flex min-h-control items-center gap-2 p-2">
                <RadioGroupItem
                  value="refund"
                  id="payment-type-refund"
                  className="size-5"
                />
                <Label htmlFor="payment-type-refund">{t("payment.typeRefund")}</Label>
              </div>
            </RadioGroup>
          )}
          {shouldShowRefundUnavailable && (
            <p
              role="status"
              className="text-sm text-muted-foreground"
            >
              {t("payment.refundUnavailable")}
            </p>
          )}
          <div
            hidden={isRefundUnavailable}
            className="flex flex-col gap-2"
          >
            <Label htmlFor="payment-term">
              {t(isRefund ? "payment.termRequired" : "payment.termLabel")}
            </Label>
            <Select
              value={termChoice}
              disabled={mutation.isPending}
              onValueChange={(value) => {
                setTermChoice(value)
                setIsInvalid(false)
                const chosen = application.terms.find((candidate) => candidate.termId === value)
                if (isRefund) {
                  setAmount(String(chosen?.refundableCzk ?? ""))
                } else {
                  setAmountMode(
                    (chosen ? Math.max(0, chosen.owedCzk) : application.payableCzk) > 0
                      ? "remaining"
                      : "custom",
                  )
                }
              }}
            >
              <SelectTrigger
                id="payment-term"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {isRefund ? null : (
                  <SelectItem value={WHOLE_APPLICATION}>{t("payment.wholeApplication")}</SelectItem>
                )}
                {(isRefund ? refundTerms : application.terms).map((candidate) => (
                  <SelectItem
                    key={candidate.termId}
                    value={candidate.termId}
                  >
                    {isRefund
                      ? `${termTitle(candidate)} · ${formatCzk(candidate.refundableCzk)}`
                      : termLine(candidate)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isRefund ? (
            term ? (
              <p className="-mt-2 text-sm text-muted-foreground">
                {termDates(term)} ·{" "}
                {t("payment.refundTermLimit", { amount: formatCzk(overpayment) })}
              </p>
            ) : null
          ) : isFromPayments ? (
            <div className="flex flex-col gap-1 text-sm">
              {summaryRows.map(([label, value]) => (
                <p key={label}>
                  {label}: {value}
                </p>
              ))}
            </div>
          ) : (
            <SummaryBox rows={summaryRows} />
          )}
          {!isRefund ? (
            <RadioGroup
              value={isCustomAmount ? "custom" : "remaining"}
              disabled={mutation.isPending}
              aria-label={t("payment.amountChoice")}
              className="gap-1"
              onValueChange={(value) => {
                setAmountMode(value)
                setIsInvalid(false)
              }}
            >
              {remaining > 0 ? (
                <div className={optionClass}>
                  <RadioGroupItem
                    value="remaining"
                    id="payment-remaining"
                    className={radioClass}
                  />
                  <Label htmlFor="payment-remaining">
                    {t("payment.payRemaining", { amount: formatCzk(remaining) })}
                  </Label>
                </div>
              ) : null}
              <div className={optionClass}>
                <RadioGroupItem
                  value="custom"
                  id="payment-custom"
                  className={radioClass}
                />
                <Label htmlFor="payment-custom">{t("payment.customAmount")}</Label>
              </div>
            </RadioGroup>
          ) : null}
          {isCustomAmount && !isRefundUnavailable ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="payment-amount">{t("payment.amountRequired")}</Label>
              <div className="relative">
                <Input
                  id="payment-amount"
                  type="text"
                  inputMode="numeric"
                  value={amount}
                  disabled={mutation.isPending}
                  placeholder={t("payment.placeholder")}
                  className="pr-12"
                  aria-invalid={isInvalid && !isValid}
                  aria-describedby={
                    isInvalid && !isValid
                      ? "payment-amount-hint payment-amount-error"
                      : "payment-amount-hint"
                  }
                  onChange={(event) => {
                    setAmount(event.target.value)
                    setIsInvalid(false)
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-medium text-muted-foreground"
                >
                  {t("payment.currency")}
                </span>
              </div>
              <p
                id="payment-amount-hint"
                className="text-sm text-muted-foreground"
              >
                {t(isRefund ? "payment.refundHint" : "payment.paymentHint")}
              </p>
              {isInvalid && !isValid ? (
                <p
                  id="payment-amount-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {invalidMessage}
                </p>
              ) : null}
            </div>
          ) : null}
          {hasOverpayment ? (
            <Alert className="border-status-warning bg-status-warning-bg">
              <AlertTitle className="line-clamp-none">{t("payment.overpaymentWarning")}</AlertTitle>
              <AlertDescription className="text-base">
                {t(
                  preview.isOverpaymentIncrease
                    ? "payment.overpaymentIncreaseWarningDescription"
                    : "payment.overpaymentWarningDescription",
                  { amount: previewValue },
                )}
              </AlertDescription>
            </Alert>
          ) : null}
          <div aria-live="polite">
            {isValid && isRefund && receipt !== undefined ? (
              <DetailItem label={t("payment.afterCorrection")}>
                {t("payment.refundResult", {
                  paid: formatCzk(scope.paid),
                  newPaid: formatCzk(scope.paid - receipt),
                  overpayment: formatCzk(overpayment - receipt),
                })}
              </DetailItem>
            ) : preview && isFromPayments ? (
              <p className="text-sm">
                {t(previewLabelKey)} {previewValue}
              </p>
            ) : preview && term && !hasOverpayment ? (
              <DetailItem label={t("payment.afterCorrection")}>
                {t("payment.paymentResult", {
                  paid: formatCzk(scope.paid),
                  newPaid: previewCzk(preview.paidCzk),
                  owed: previewValue,
                })}
              </DetailItem>
            ) : preview ? (
              <div className="flex flex-col gap-1 border-t pt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="text-sm text-muted-foreground">{t(previewLabelKey)}</span>
                <span className="text-lg font-semibold tabular-nums">{previewValue}</span>
              </div>
            ) : null}
          </div>
          {bankMatches.candidates.length > 0 && (
            <PaymentBankMatches
              candidates={bankMatches.candidates}
              selectedId={bankMatches.selected?.id}
              onSelect={bankMatches.select}
              isDisabled={mutation.isPending || bankMatches.isChecking}
            />
          )}
          {bankMatches.isError && (
            <Alert variant="warning">
              <AlertDescription>{t("payment.bankMatch.lookupFailed")}</AlertDescription>
            </Alert>
          )}
          {mutation.error ? (
            <Alert variant="destructive">
              {isRefund && !isUncertain ? (
                <AlertTitle className="line-clamp-none">{t("payment.refundFailed")}</AlertTitle>
              ) : null}
              <AlertDescription>
                {isUncertain ? t("payment.uncertainRecord") : mutation.error.message}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="sm:flex-1"
              disabled={mutation.isPending}
              onClick={onClose}
            >
              {t("payment.dialogCancel")}
            </Button>
            {isUncertain ? (
              <RefreshAfterWrite
                label={t("payment.refreshOverview")}
                onRefreshed={onClose}
              />
            ) : (
              <PendingButton
                type="submit"
                size="lg"
                className="sm:flex-1"
                isPending={mutation.isPending}
                disabled={isRefundUnavailable || mutation.isPending || bankMatches.isChecking}
              >
                {mutation.isPending
                  ? t("payment.saving")
                  : isRefund
                    ? t(isRefundUnavailable ? "payment.confirm" : "payment.refund")
                    : t("payment.record")}
              </PendingButton>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** The amounts the dialog works with, as label – value rows on the subtle surface. */
export function SummaryBox({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="flex flex-col gap-1.5 rounded-lg bg-muted px-4 py-3 text-sm">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
