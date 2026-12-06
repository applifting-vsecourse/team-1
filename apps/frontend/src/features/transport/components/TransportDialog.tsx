import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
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
import { formatDate } from "@/lib/date"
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

type Values = { name: string; departurePlace: string; departureAt: string; instructions: string }

// Add or edit a way of transport of a term: a ride (name, place and time of departure) or own
// transport (only instructions). Both can carry optional instructions for the participant.
// Figma v2: US-65 Přidat způsob dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21206-64321 (360 px: node-id=21206-64486); edit own transport 21206-64053.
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
  const schema = z
    .object({
      name: isRide ? z.string().trim().min(1, required).max(100, t("tooLong")) : z.string(),
      departurePlace: isRide
        ? z.string().trim().min(1, required).max(200, t("tooLong"))
        : z.string(),
      departureAt: z.string(),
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
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch {
      return
    }
    notify.success(t("detailsSaved"))
    onClose()
  })
  const isPending = mutation.isPending || form.formState.isSubmitting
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
        className={cn(
          "max-h-[90dvh] overflow-y-auto bg-card",
          transport ? "sm:max-w-132" : "sm:max-w-170",
        )}
      >
        <p className="pr-dialog-close text-xs font-medium wrap-anywhere text-muted-foreground uppercase">
          {termTitle({ ...term, name: term.termName })}
        </p>
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            <fieldset
              disabled={isPending}
              className="flex min-w-0 flex-col gap-4"
            >
              {!transport && canAddOwn ? (
                <div className="flex flex-col gap-2">
                  <Label>{t("typeLabel")}</Label>
                  <RadioGroup
                    value={kind}
                    onValueChange={(value) => {
                      setKind(value === "OWN" ? "OWN" : "SCHEDULED")
                    }}
                  >
                    {(["SCHEDULED", "OWN"] as const).map((value) => (
                      <div
                        key={value}
                        className="flex min-h-control items-start gap-2 p-2"
                      >
                        <RadioGroupItem
                          value={value}
                          id={`transport-kind-${value}`}
                          className="size-5 shrink-0"
                        />
                        <div className="flex flex-col">
                          <Label htmlFor={`transport-kind-${value}`}>
                            {t(value === "OWN" ? "typeOwn" : "typeRide")}
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            {t(value === "OWN" ? "typeOwnHint" : "typeRideHint")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              ) : null}
              {isRide && !transport && copyable.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <FormLabel htmlFor="transport-copy">{t("copyLabel")}</FormLabel>
                  <Select
                    onValueChange={(id) => {
                      const source = copyable.find((item) => item.id === id)
                      if (!source) return
                      form.setValue("name", source.name)
                      form.setValue("departurePlace", source.departurePlace ?? "")
                      form.setValue("instructions", source.instructions ?? "")
                    }}
                  >
                    <SelectTrigger
                      id="transport-copy"
                      className="[&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]>span]:truncate"
                    >
                      <SelectValue placeholder={t("copyPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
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
                  <p className="text-xs text-muted-foreground">{t("copyHint")}</p>
                </div>
              ) : null}
              {isRide ? (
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
                        <FormDescription className="text-xs">{t("whenHint")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : null}
              <FormField
                control={form.control}
                name="instructions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("instructionsLabel")}</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        className="resize-y"
                        rows={4}
                        placeholder={t("instructionsPlaceholder")}
                        maxLength={2000}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </fieldset>
            {mutation.isError ? (
              <ErrorState
                title={t("saveFailed")}
                error={mutation.error}
              />
            ) : null}
            <DialogFooter className="gap-4">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="sm:w-38"
                  disabled={isPending}
                >
                  {t("cancelChanges")}
                </Button>
              </DialogClose>
              <PendingButton
                type="submit"
                size="lg"
                className="sm:w-38"
                isPending={isPending}
              >
                {isPending
                  ? t("state.saving", { ns: "common" })
                  : t(transport ? "save" : "addSubmit")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
