import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { isNetworkError } from "ky"
import { CircleAlert } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { isIsoDate } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"
import { FixedDateTermFields } from "@/features/events/components/FixedDateTermFields"
import { TermDateAndPriceFields } from "@/features/events/components/TermDateAndPriceFields"
import { TermDueStep } from "@/features/events/components/TermDueStep"
import { useCreateTerm, useUpdateTerm } from "@/features/events/hooks/useTermMutations"
import {
  hasTermBegun,
  paymentDateError,
  paymentDateErrorParams,
} from "@/features/events/lib/payment-date"
import { isWithinMaxTermLength } from "@/features/events/lib/term-length"
import { MAX_TERM_PRICE_CZK, termPriceError } from "@/features/events/lib/term-price"

const createSchema = (t: TFunction<"events">, isPaymentDateRequired: boolean) =>
  z
    .object({
      name: z.string().trim(),
      startsOn: z
        .string()
        .min(1, t("terms.form.fieldRequired"))
        .refine(isIsoDate, t("terms.form.dateFormat")),
      endsOn: z
        .string()
        .min(1, t("terms.form.fieldRequired"))
        .refine(isIsoDate, t("terms.form.dateFormat")),
      paymentDueOn: z.string(),
      priceCzk: z.string().superRefine((price, context) => {
        const error = termPriceError(price)
        if (error) {
          context.addIssue({
            code: "custom",
            message: t(error, { price: formatCzk(MAX_TERM_PRICE_CZK) }),
          })
        }
      }),
    })
    .superRefine((values, context) => {
      if (!isPaymentDateRequired || hasTermBegun(values.startsOn)) return
      const error = paymentDateError(values.paymentDueOn, values.startsOn)
      if (error) {
        context.addIssue({
          code: "custom",
          path: ["paymentDueOn"],
          message: t(error, paymentDateErrorParams(values.startsOn)),
        })
      }
    })
    .refine(
      (values) =>
        !isIsoDate(values.startsOn) ||
        !isIsoDate(values.endsOn) ||
        values.endsOn >= values.startsOn,
      {
        path: ["endsOn"],
        message: t("terms.form.endBeforeStart"),
      },
    )
    .refine(
      (values) =>
        !isIsoDate(values.startsOn) ||
        !isIsoDate(values.endsOn) ||
        values.endsOn < values.startsOn ||
        isWithinMaxTermLength(values.startsOn, values.endsOn),
      {
        path: ["endsOn"],
        message: t("terms.form.tooLong"),
      },
    )

export type TermFormValues = z.infer<ReturnType<typeof createSchema>>

type TermFormDialogProps = {
  eventId: string
  isPaymentDateFixed?: boolean
  /** The term being edited; without it the dialog adds a new one. */
  term: EventTerm | null
  onClose: () => void
  onSaved: (kind: "added" | "edited", term: EventTerm) => void
  /** Opens the cancel confirmation of the edited term. */
  onCancelTerm: (term: EventTerm) => void
}

/**
 * X16 / X16a / X17: add or edit a term — name, period and price per person.
 * The dialog is mounted only while open, so its form always starts fresh.
 */
// Figma: Přidat termín · datum splatnosti v režimu pevného data · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28035-11357 (mobile 28035-12158)
// Figma: Krok 1 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-56077 (mobile 28422-56393)
export function TermFormDialog({
  eventId,
  isPaymentDateFixed = false,
  term,
  onClose,
  onSaved,
  onCancelTerm,
}: TermFormDialogProps) {
  const { t } = useTranslation(["events", "common"])
  const isPaymentDateRequired = isPaymentDateFixed && !term
  const [isChoosingDue, setIsChoosingDue] = useState(false)
  const schema = useMemo(() => createSchema(t, isPaymentDateRequired), [t, isPaymentDateRequired])
  const form = useForm<TermFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: term?.name ?? "",
      startsOn: term?.startsOn ?? "",
      endsOn: term?.endsOn ?? "",
      priceCzk: term ? String(term.priceCzk) : "",
      paymentDueOn: "",
    },
  })
  const [startsOn, endsOn] = useWatch({ control: form.control, name: ["startsOn", "endsOn"] })
  const hasChangedDates =
    term &&
    isIsoDate(startsOn) &&
    isIsoDate(endsOn) &&
    startsOn <= endsOn &&
    (startsOn !== term.startsOn || endsOn !== term.endsOn)
  const shouldReplaceDueDate = Boolean(
    isPaymentDateFixed &&
    term &&
    startsOn !== term.startsOn &&
    isIsoDate(startsOn) &&
    !hasTermBegun(startsOn) &&
    (!term.paymentDueOn || term.paymentDueOn >= startsOn),
  )
  const due = useWatch({ control: form.control, name: "paymentDueOn" })
  const create = useCreateTerm(eventId)
  const update = useUpdateTerm(eventId, term?.id ?? "")
  const mutation = term ? update : create

  const onSubmit = (values: TermFormValues) => {
    if (shouldReplaceDueDate && !isChoosingDue) {
      form.setValue("paymentDueOn", "")
      setIsChoosingDue(true)
      return
    }
    if (isChoosingDue && paymentDateError(values.paymentDueOn, values.startsOn)) return
    mutation.mutate(
      {
        name: values.name,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        priceCzk: Number(values.priceCzk),
        ...((isPaymentDateRequired || shouldReplaceDueDate) &&
          !hasTermBegun(values.startsOn) && { paymentDueOn: values.paymentDueOn }),
      },
      { onSuccess: (saved) => onSaved(term ? "edited" : "added", saved) },
    )
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className={cn(
          "gap-4 p-4 sm:p-6",
          isPaymentDateFixed ? "sm:max-w-lg" : "max-sm:px-3 sm:max-w-200",
        )}
        aria-describedby={
          isPaymentDateFixed && !shouldReplaceDueDate ? undefined : "term-form-description"
        }
        closeButtonDisabled={mutation.isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (mutation.isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-lg tracking-tight">
            {term ? t("terms.form.editTitle") : t("terms.form.addTitle")}
          </DialogTitle>
          {shouldReplaceDueDate ? (
            <DialogDescription id="term-form-description">
              {t(isChoosingDue ? "terms.form.dueStep" : "terms.form.periodStep")}
            </DialogDescription>
          ) : !isPaymentDateFixed ? (
            <DialogDescription id="term-form-description">
              {t("terms.form.description")}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            {isChoosingDue && term ? (
              <TermDueStep
                key={startsOn}
                startsOn={startsOn}
                endsOn={endsOn}
                previous={term.paymentDueOn}
                selected={due}
                onChange={(date) => form.setValue("paymentDueOn", date)}
                isPending={mutation.isPending}
              />
            ) : isPaymentDateFixed ? (
              <FixedDateTermFields
                isEditing={Boolean(term)}
                form={form}
                startsOn={startsOn}
                endsOn={endsOn}
                isPending={mutation.isPending}
              />
            ) : (
              <TermDateAndPriceFields
                form={form}
                startsOn={startsOn}
                endsOn={endsOn}
                isPending={mutation.isPending}
              />
            )}
            {hasChangedDates && !isChoosingDue ? (
              <Alert variant="warning">
                <CircleAlert />
                <AlertDescription>{t("terms.form.clearStayWarning")}</AlertDescription>
              </Alert>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>
                  {isNetworkError(mutation.error)
                    ? t("common:state.offline")
                    : mutation.error.message}
                </AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              {term && !isChoosingDue && !shouldReplaceDueDate ? (
                // X17: the destructive action sits apart on the left as a red quiet button.
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  className="text-destructive hover:text-destructive sm:mr-auto"
                  disabled={mutation.isPending}
                  onClick={() => onCancelTerm(term)}
                >
                  {t("terms.cancel")}
                </Button>
              ) : null}
              {!shouldReplaceDueDate || isChoosingDue ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={mutation.isPending}
                  onClick={
                    isChoosingDue
                      ? () => {
                          setIsChoosingDue(false)
                          mutation.reset()
                        }
                      : onClose
                  }
                >
                  {t(isChoosingDue ? "terms.form.returnToTerm" : "terms.form.close")}
                </Button>
              ) : null}
              <PendingButton
                type="submit"
                className={shouldReplaceDueDate ? "flex-1" : undefined}
                size="lg"
                disabled={isChoosingDue && Boolean(paymentDateError(due, startsOn))}
                isPending={mutation.isPending}
              >
                {mutation.isPending
                  ? t("terms.form.saving")
                  : shouldReplaceDueDate && !isChoosingDue
                    ? t("terms.form.nextDue")
                    : term
                      ? t("terms.form.save")
                      : t("terms.form.submitAdd")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
