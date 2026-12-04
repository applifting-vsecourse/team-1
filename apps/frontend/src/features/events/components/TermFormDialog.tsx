import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { CircleAlert } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { isIsoDate } from "@/lib/date-input"

import type { EventTerm } from "@/features/events/api/terms"
import { TermRangeCalendar } from "@/features/events/components/TermRangeCalendar"
import { useCreateTerm, useUpdateTerm } from "@/features/events/hooks/useTermMutations"
import { isWithinMaxTermLength } from "@/features/events/lib/term-length"

const createSchema = (t: TFunction<"events">) =>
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
      priceCzk: z.string().regex(/^\d{1,7}$/, t("terms.form.priceRequired")),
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

type FormValues = z.infer<ReturnType<typeof createSchema>>

type TermFormDialogProps = {
  eventId: string
  eventName: string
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
// Figma (Design system): US-13 Přidat termín · desktop · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15409-10617
// Figma (Design system): US-13 Přidat termín · mobil · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15409-10704
// Figma (Design system): US-13 Upravit termín · desktop · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15409-10933
// Figma (Design system): US-13 Upravit termín · mobil · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15409-11020
// Figma (Design system): X16 Přidat termín · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=12283-2
// Figma (Design system): X16a Přidat termín · neplatná data · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=12283-675
// Figma (Design system): X16b Přidat termín · chybí cena · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=12639-295
// Figma (Design system): X17 Upravit termín · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=12283-302
export function TermFormDialog({
  eventId,
  eventName,
  term,
  onClose,
  onSaved,
  onCancelTerm,
}: TermFormDialogProps) {
  const { t } = useTranslation("events")
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: term?.name ?? "",
      startsOn: term?.startsOn ?? "",
      endsOn: term?.endsOn ?? "",
      priceCzk: term ? String(term.priceCzk) : "",
    },
  })
  const [startsOn, endsOn] = useWatch({ control: form.control, name: ["startsOn", "endsOn"] })
  const hasChangedDates =
    term &&
    isIsoDate(startsOn) &&
    isIsoDate(endsOn) &&
    startsOn <= endsOn &&
    (startsOn !== term.startsOn || endsOn !== term.endsOn)
  const create = useCreateTerm(eventId)
  const update = useUpdateTerm(eventId, term?.id ?? "")
  const mutation = term ? update : create

  const onSubmit = (values: FormValues) =>
    mutation.mutate(
      {
        name: values.name,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        priceCzk: Number(values.priceCzk),
      },
      { onSuccess: (saved) => onSaved(term ? "edited" : "added", saved) },
    )

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 p-4 max-sm:px-3 sm:max-w-200 sm:p-6"
        closeButtonDisabled={mutation.isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (mutation.isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <p className="text-xs font-medium text-muted-foreground uppercase">{eventName}</p>
          <DialogTitle className="text-lg tracking-tight">
            {term ? t("terms.form.editTitle") : t("terms.form.addTitle")}
          </DialogTitle>
          <DialogDescription>{t("terms.form.description")}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,408px)]">
              <div className="flex min-w-0 flex-col gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="data-[error=true]:text-foreground">
                        {t("terms.form.name")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          autoComplete="off"
                          placeholder={t("terms.form.namePlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>{t("terms.form.nameHint")}</FormDescription>
                    </FormItem>
                  )}
                />
                <div className="flex flex-col gap-4">
                  <FormField
                    control={form.control}
                    name="startsOn"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="data-[error=true]:text-foreground">
                          {t("terms.form.startsOn")}
                        </FormLabel>
                        <FormControl>
                          <DateField
                            {...field}
                            disabled={mutation.isPending}
                          />
                        </FormControl>
                        <FormMessage className="text-xs leading-[18px] font-medium" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="endsOn"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="data-[error=true]:text-foreground">
                          {t("terms.form.endsOn")}
                        </FormLabel>
                        <FormControl>
                          <DateField
                            {...field}
                            disabled={mutation.isPending}
                          />
                        </FormControl>
                        <FormMessage className="text-xs leading-[18px] font-medium" />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="priceCzk"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="data-[error=true]:text-foreground">
                        {t("terms.form.price")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          {...field}
                        />
                      </FormControl>
                      {form.formState.errors.priceCzk ? (
                        <FormMessage className="text-xs leading-[18px] font-medium" />
                      ) : (
                        <FormDescription className="text-xs leading-[18px] font-medium">
                          {t("terms.form.priceHelper")}
                        </FormDescription>
                      )}
                    </FormItem>
                  )}
                />
              </div>
              <TermRangeCalendar
                isDisabled={mutation.isPending}
                startsOn={startsOn}
                endsOn={endsOn}
                onChange={(start, end) => {
                  form.setValue("startsOn", start, { shouldDirty: true })
                  form.setValue("endsOn", end, { shouldDirty: true })
                  if (form.formState.isSubmitted) void form.trigger(["startsOn", "endsOn"])
                }}
              />
            </div>
            {hasChangedDates ? (
              <Alert variant="warning">
                <CircleAlert />
                <AlertDescription>{t("terms.form.clearStayWarning")}</AlertDescription>
              </Alert>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{mutation.error.message}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              {term ? (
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
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={mutation.isPending}
                onClick={onClose}
              >
                {t("terms.form.close")}
              </Button>
              <PendingButton
                type="submit"
                size="lg"
                isPending={mutation.isPending}
              >
                {mutation.isPending
                  ? t("terms.form.saving")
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
