import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { DialogStep } from "@/components/molecules/DialogStep"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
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
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatDate, formatDateTime } from "@/lib/date"
import { notify } from "@/lib/notify"
import { termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import {
  saveTransport,
  transportKeys,
  type TermTransport,
  type TransportKind,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { dayOf, fromDateTimeValue, toDateTimeValue } from "@/features/transport/lib/departure"

type Values = {
  name: string
  departurePlace: string
  departureAt: string
  capacity: string
  instructions: string
}

/** The largest whole number the database column holds. */
// Mirrors MAX_CAPACITY in the backend transport domain: there is no package shared by the apps.
const MAX_CAPACITY = 2_147_483_647

const isCapacity = (value: string) =>
  value === "" || (/^\d+$/.test(value) && Number(value) > 0 && Number(value) <= MAX_CAPACITY)

// Add or edit a way of transport of a term: a ride (name, place and time of departure) or own
// transport (only instructions). Both can carry optional instructions for the participant.
// Figma v2: Přidat způsob dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-4859
// 360 px: 28355-5095; Odjezd: 28355-5221, 28355-5450; Kapacita a pokyny: 28355-5576, 28355-5804.
// The design notes (28354-4837) describe navigation and saving for edits.
export function TransportDialog({
  eventId,
  term,
  kind: initialKind,
  transport,
  canAddOwn,
  copyable,
  onClose,
}: {
  eventId: string
  term: TermTransport
  /** The kind of an existing transport; a new one starts as a ride and can be switched. */
  kind: TransportKind
  /** Present when editing. */
  transport?: TransportSummary
  /** Own transport is offered once per term. */
  canAddOwn: boolean
  /** Rides of other terms to start a new one from. */
  copyable: TransportSummary[]
  onClose: () => void
}) {
  const { t } = useTranslation(["transport", "common"])
  const client = useQueryClient()
  const required = t("required")
  const [kind, setKind] = useState(initialKind)
  const isRide = kind === "SCHEDULED"
  const [step, setStep] = useState(1)
  const [sourceId, setSourceId] = useState("")
  const isAdding = !transport
  const isRideEdit = Boolean(transport) && isRide
  const total = isAdding && isRide ? 3 : 2
  const isTypeStep = isAdding && step === 1
  const isDepartureStep = isRide && step === (isAdding ? 2 : 1)
  const isAddConfirmation = isAdding && step === total
  const canSubmit = !isAdding || isAddConfirmation
  const hasOptions = isAddConfirmation || (isRideEdit && !isDepartureStep) || (!isAdding && !isRide)
  const schema = z
    .object({
      name: isRide ? z.string().trim().min(1, required).max(100, t("tooLong")) : z.string(),
      departurePlace: isRide
        ? z.string().trim().min(1, required).max(200, t("tooLong"))
        : z.string(),
      departureAt: z.string(),
      capacity: isRide ? z.string().trim().refine(isCapacity, t("capacityInvalid")) : z.string(),
      instructions: z.string().trim().max(2000, t("tooLong")),
    })
    .superRefine((values, context) => {
      if (!isRide) return
      if (fromDateTimeValue(values.departureAt) === null) {
        context.addIssue({ code: "custom", path: ["departureAt"], message: t("whenInvalid") })
      } else if (dayOf(values.departureAt) > term.endsOn) {
        context.addIssue({
          code: "custom",
          path: ["departureAt"],
          message: t("afterTermEnd", { date: formatDate(term.endsOn) }),
        })
      }
    })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: transport?.name ?? "",
      departurePlace: transport?.departurePlace ?? "",
      departureAt: transport?.departureAt ? toDateTimeValue(transport.departureAt) : "",
      capacity: String(transport?.capacity ?? ""),
      instructions: transport?.instructions ?? "",
    },
  })
  const mutation = useMutation({
    mutationFn: (values: Values) => {
      const input = isRide
        ? {
            name: values.name,
            departurePlace: values.departurePlace,
            departureAt: fromDateTimeValue(values.departureAt) ?? "",
            capacity: values.capacity === "" ? null : Number(values.capacity),
            instructions: values.instructions,
          }
        : { instructions: values.instructions }
      return saveTransport(
        eventId,
        input,
        transport ? { id: transport.id } : { termId: term.termId, kind },
      )
    },
    onSuccess: () => client.invalidateQueries({ queryKey: transportKeys.event(eventId) }),
  })
  const advance = async () => {
    if (
      isDepartureStep &&
      !(await form.trigger(["name", "departurePlace", "departureAt"], { shouldFocus: true }))
    ) {
      return
    }
    setStep(step + 1)
  }
  const submit = form.handleSubmit(
    async (values) => {
      try {
        await mutation.mutateAsync(values)
      } catch {
        return
      }
      notify.success(t("detailsSaved"))
      onClose()
    },
    (errors) => {
      if (isRideEdit && (errors.name || errors.departurePlace || errors.departureAt)) {
        setStep(1)
      } else if (isRideEdit && (errors.capacity || errors.instructions)) {
        setStep(2)
      }
    },
  )
  const isPending = mutation.isPending || form.formState.isSubmitting
  const finalDeparture =
    isRide && isAddConfirmation ? fromDateTimeValue(form.getValues("departureAt")) : null
  const stepTitle = isTypeStep
    ? t("createSteps.type")
    : isDepartureStep
      ? t("createSteps.departure")
      : t("createSteps.capacity")
  const title = transport ? t(isRide ? "editTitle" : "editOwnTitle") : t("add")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        closeButtonDisabled={isPending}
        className={cn(
          "max-h-[90dvh] overflow-y-auto bg-card",
          isRideEdit || isAdding ? "sm:max-w-120" : "sm:max-w-132",
          isAdding && "max-sm:p-5 max-sm:[&_[data-slot=dialog-close]]:right-5",
        )}
      >
        {isAdding || isRideEdit ? null : (
          <p className="pr-dialog-close text-xs font-medium wrap-anywhere text-muted-foreground uppercase">
            {termTitle({ ...term, name: term.termName })}
          </p>
        )}
        <DialogHeader>
          <DialogTitle className={cn(isAdding && "text-xl")}>{title}</DialogTitle>
        </DialogHeader>
        {isAdding || isRideEdit ? (
          <DialogStep
            step={step}
            total={total}
            title={stepTitle}
            navigation={
              isRideEdit
                ? {
                    titles: [t("createSteps.departure"), t("createSteps.capacity")],
                    disabled: isPending,
                    onStepChange: setStep,
                  }
                : undefined
            }
          />
        ) : null}
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              if (canSubmit) {
                void submit(event)
              } else {
                event.preventDefault()
                void advance()
              }
            }}
          >
            <fieldset
              disabled={isPending}
              className="flex min-w-0 flex-col gap-4"
            >
              {isTypeStep ? (
                <div className="flex flex-col gap-2">
                  <Label id="transport-type-label">{t("typeLabel")}</Label>
                  <RadioGroup
                    className="gap-2"
                    aria-labelledby="transport-type-label"
                    value={kind}
                    onValueChange={(value) => {
                      setKind(value === "OWN" ? "OWN" : "SCHEDULED")
                    }}
                  >
                    {(["SCHEDULED", "OWN"] as const)
                      .filter((value) => value !== "OWN" || canAddOwn)
                      .map((value) => (
                        <div
                          key={value}
                          className="flex items-start gap-3"
                        >
                          <RadioGroupItem
                            value={value}
                            id={`transport-kind-${value}`}
                            className="size-5 shrink-0"
                          />
                          <div className="flex flex-col gap-1">
                            <Label
                              className="text-base font-normal"
                              htmlFor={`transport-kind-${value}`}
                            >
                              {t(value === "OWN" ? "typeOwn" : "typeRide")}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              {t(value === "OWN" ? "typeOwnHint" : "typeRideHint")}
                            </p>
                          </div>
                        </div>
                      ))}
                  </RadioGroup>
                </div>
              ) : null}
              {isRide && isTypeStep && copyable.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="transport-copy">{t("copyLabel")}</Label>
                  <Select
                    value={sourceId || "none"}
                    onValueChange={(id) => {
                      const source = copyable.find((item) => item.id === id)
                      setSourceId(source?.id ?? "")
                      form.setValue("name", source?.name ?? "")
                      form.setValue("departurePlace", source?.departurePlace ?? "")
                    }}
                  >
                    <SelectTrigger
                      id="transport-copy"
                      className="[&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]>span]:truncate"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("createSteps.noCopy")}</SelectItem>
                      {copyable.map((item) => (
                        <SelectItem
                          key={item.id}
                          value={item.id}
                        >
                          <span className="min-w-0 wrap-anywhere">
                            {item.name} · {item.departurePlace}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">{t("copyHint")}</p>
                </div>
              ) : null}
              {isDepartureStep ? (
                <>
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("nameLabel")}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            maxLength={100}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="departurePlace"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("placeLabel")}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            maxLength={200}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="departureAt"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("whenLabel")}</FormLabel>
                        <FormControl>
                          <DateField
                            hasTime
                            isCompact
                            openOn={term.startsOn}
                            max={term.endsOn}
                            {...field}
                          />
                        </FormControl>
                        {isRideEdit ? null : <FormDescription>{t("whenHint")}</FormDescription>}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : null}
              {isRide && hasOptions ? (
                <FormField
                  control={form.control}
                  name="capacity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("capacityLabel")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="numeric"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
              {hasOptions ? (
                <FormField
                  control={form.control}
                  name="instructions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("instructionsLabel")}</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          className={cn("resize-y", isAdding && "min-h-control py-2")}
                          rows={isAdding ? 1 : 4}
                          placeholder={t("instructionsPlaceholder")}
                          maxLength={2000}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </fieldset>
            {finalDeparture ? (
              <div className="flex flex-col gap-1 rounded-lg bg-wash p-4 text-sm">
                <p className="font-semibold">{t("createSteps.summary")}</p>
                <p>
                  {t("typeRide")} · {form.getValues("name").trim()}
                </p>
                <p className="text-muted-foreground">
                  {form.getValues("departurePlace").trim()} · {formatDateTime(finalDeparture)}
                </p>
              </div>
            ) : null}
            {isDepartureStep ? (
              <p className="text-xs text-muted-foreground">{t("requiredNote")}</p>
            ) : null}
            {mutation.isError ? (
              <ErrorState
                title={t("saveFailed")}
                error={mutation.error}
              />
            ) : null}
            <DialogFooter className={isAdding || isRideEdit ? "sm:*:flex-none" : "gap-4"}>
              {isAdding && !isTypeStep ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isPending}
                  onClick={() => {
                    mutation.reset()
                    setStep(step - 1)
                  }}
                >
                  {t("common:dialogStep.back")}
                </Button>
              ) : (
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className={cn(!isAdding && !isRideEdit && "sm:w-38")}
                    disabled={isPending}
                  >
                    {t(isAdding ? "cancel" : "cancelChanges")}
                  </Button>
                </DialogClose>
              )}
              <PendingButton
                type="submit"
                size="lg"
                className={cn(!isAdding && !isRideEdit && "sm:w-38")}
                isPending={isPending}
              >
                {isPending
                  ? t("state.saving", { ns: "common" })
                  : !canSubmit
                    ? t("common:dialogStep.next")
                    : t(transport ? "save" : "addSubmit")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
