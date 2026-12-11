import { useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ChevronDown, TriangleAlert } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { parseTimeInput } from "@/lib/date-input"
import { notify } from "@/lib/notify"
import { termDates } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import {
  programKeys,
  saveProgramBlock,
  type ProgramBlock,
  type ProgramBlockInput,
  type TermProgram,
} from "@/features/program/api/program"
import { TimeSelect } from "@/features/program/components/TimeSelect"
import { overlapping, toMinutes } from "@/features/program/lib/calendar"
import { daysOfTerm, formatDay, timeRange } from "@/features/program/lib/days"

type Values = ProgramBlockInput

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** A new block starts at 9:00 and lasts an hour; the minutes stay on `00` until changed. */
const DEFAULT_START = "09:00"
const DEFAULT_END = "10:00"

/** One hour after `time`, kept within the day. */
function hourAfter(time: string): string {
  const minutes = Math.min(toMinutes(time) + 60, 23 * 60 + 59)
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
}

// Add or edit a block of the program of a term: day (only the days of the term), time from–to, name
// (required), place and description. A change shows to the participants at once.
// Overlap warning: X25e · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23390-121032
// Design: Figma (Design system v2) · X25 Přidat blok / X25a Upravit blok / X25b Chyby u polí /
// X25c Den mimo termín · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23264-91877
// Figma: #660 · Prefilled form · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-45136
// Figma: #660 · Overlap warning · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-45776
export function ProgramBlockDialog({
  eventId,
  term,
  block,
  defaultDate,
  defaultTimes,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  term: TermProgram
  /** Present when editing. */
  block?: ProgramBlock
  /** The day a new block starts on. */
  defaultDate: string
  defaultTimes?: Pick<Values, "startTime" | "endTime">
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation("program")
  const client = useQueryClient()
  const [isOptionsOpen, setOptionsOpen] = useState([block?.place, block?.description].some(Boolean))
  const nameInput = useRef<HTMLInputElement>(null)
  const days = daysOfTerm(term)
  // A block that kept a day the term no longer has stays selectable, so the error can be shown.
  const options = block && !days.includes(block.date) ? [block.date, ...days] : days
  const timeField = z
    .string()
    .transform((value) => parseTimeInput(value) ?? value)
    .pipe(z.string().regex(TIME, t("timeInvalid")))
  const schema = z
    .object({
      date: z.string(),
      startTime: timeField,
      endTime: timeField,
      name: z.string().trim().min(1, t("nameRequired")).max(100, t("tooLong")),
      place: z.string().trim().max(200, t("tooLong")),
      description: z.string().trim().max(2000, t("tooLong")),
    })
    .superRefine((values, context) => {
      if (!days.includes(values.date)) {
        context.addIssue({
          code: "custom",
          path: ["date"],
          message: t("dayOutsideTerm", { dates: termDates(term) }),
        })
      }
      if (
        TIME.test(values.startTime) &&
        TIME.test(values.endTime) &&
        values.endTime <= values.startTime
      ) {
        context.addIssue({ code: "custom", path: ["endTime"], message: t("endBeforeStart") })
      }
    })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: block?.date ?? defaultDate,
      startTime: block?.startTime ?? defaultTimes?.startTime ?? DEFAULT_START,
      endTime: block?.endTime ?? defaultTimes?.endTime ?? DEFAULT_END,
      name: block?.name ?? "",
      place: block?.place ?? "",
      description: block?.description ?? "",
    },
  })
  const mutation = useMutation({
    mutationFn: (values: Values) =>
      saveProgramBlock(eventId, values, block ? { id: block.id } : { termId: term.termId }),
    onSuccess: () => client.invalidateQueries({ queryKey: programKeys.event(eventId) }),
  })
  const submit = form.handleSubmit(
    async (values) => {
      try {
        await mutation.mutateAsync(values)
      } catch {
        return
      }
      notify.success(t("saved"), t("savedDescription"), `program-block-saved:${eventId}`)
      onClose()
    },
    ({ place, description }) => {
      if (place || description) setOptionsOpen(true)
    },
  )
  const [date, startTime, endTime] = useWatch({
    control: form.control,
    name: ["date", "startTime", "endTime"],
  })
  // A warning, not an error: parallel activities are allowed, but a clash is usually a slip.
  const start = parseTimeInput(startTime, { canAcceptBareHour: false })
  const end = parseTimeInput(endTime, { canAcceptBareHour: false })
  const clashes =
    start && end && start < end
      ? overlapping(term.blocks, { date, startTime: start, endTime: end }, block?.id)
      : []
  const isPending = mutation.isPending || form.formState.isSubmitting
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="bg-card p-4 sm:max-w-140 sm:p-6"
        onOpenAutoFocus={(event) => {
          if (defaultTimes && nameInput.current) {
            event.preventDefault()
            nameInput.current.focus()
          }
        }}
      >
        <DialogTitle>{t(block ? "editTitle" : "addTitle")}</DialogTitle>
        <DialogDescription>{t(block ? "hintEdit" : "hintAdd")}</DialogDescription>
        <Form {...form}>
          <form
            noValidate
            className="flex min-w-0 flex-col gap-3"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            <fieldset
              disabled={isPending}
              className={cn("flex min-w-0 flex-col", defaultTimes ? "gap-4" : "gap-3 px-1 py-1")}
            >
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("dayLabel")} *</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {options.map((day) => (
                          <SelectItem
                            key={day}
                            value={day}
                          >
                            {formatDay(day, defaultTimes ? "short" : "long")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div
                className={cn(
                  "grid items-start sm:grid-cols-2",
                  defaultTimes ? "grid-cols-2 gap-3" : "grid-cols-1 gap-4",
                )}
              >
                <FormField
                  control={form.control}
                  name="startTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("startLabel")} *</FormLabel>
                      <FormControl>
                        <TimeSelect
                          value={field.value}
                          hasSuggestions={!defaultTimes}
                          onChange={(time) => {
                            field.onChange(time)
                            if (TIME.test(time) && form.getValues("endTime") <= time) {
                              form.setValue("endTime", hourAfter(time))
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="endTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("endLabel")} *</FormLabel>
                      <FormControl>
                        <TimeSelect
                          value={field.value}
                          hasSuggestions={!defaultTimes}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("nameLabel")} *</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        ref={(input) => {
                          field.ref(input)
                          nameInput.current = input
                        }}
                        maxLength={100}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Collapsible
                open={isOptionsOpen}
                onOpenChange={setOptionsOpen}
              >
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="group justify-start px-0"
                  >
                    <ChevronDown
                      aria-hidden
                      className="group-data-[state=open]:rotate-180"
                    />
                    {t("moreOptions")}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-3 pt-2">
                  <FormField
                    control={form.control}
                    name="place"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("placeLabel")}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            maxLength={200}
                            placeholder={defaultTimes ? t("placePlaceholder") : undefined}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("descriptionLabel")}</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={4}
                            maxLength={2000}
                            placeholder={defaultTimes ? t("descriptionPlaceholder") : undefined}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CollapsibleContent>
              </Collapsible>
              {clashes.length > 0 && (
                <Alert
                  variant="warning"
                  className="max-h-32 shrink-0 overflow-y-auto"
                >
                  <TriangleAlert />
                  <AlertTitle className="text-base font-semibold">
                    {t(clashes.length === 1 ? "overlapWarningSingle" : "overlapWarningMultiple", {
                      blocks: clashes
                        .map((item) =>
                          t("overlapBlock", {
                            name: item.name,
                            time: timeRange(item),
                          }),
                        )
                        .join(", "),
                    })}
                  </AlertTitle>
                  <AlertDescription className="text-foreground">
                    {t("overlapWarningHint")}
                  </AlertDescription>
                </Alert>
              )}
              <p className="text-xs text-muted-foreground">* {t("required")}</p>
            </fieldset>
            {mutation.isError ? (
              <ErrorState
                title={t("saveFailed")}
                error={mutation.error}
              />
            ) : null}
            <DialogFooter
              className={cn(
                "bg-card sm:items-center",
                defaultTimes ? "gap-3 sm:*:flex-none" : "gap-2 border-t pt-3",
              )}
            >
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isPending}
                >
                  {t(defaultTimes ? "cancelCreation" : "cancel")}
                </Button>
              </DialogClose>
              <PendingButton
                isPending={isPending}
                type="submit"
                size="lg"
              >
                {t(block ? "save" : "add")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
