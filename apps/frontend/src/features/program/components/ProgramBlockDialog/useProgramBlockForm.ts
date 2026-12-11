import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { parseTimeInput } from "@/lib/date-input"
import { notify } from "@/lib/notify"
import { termDates } from "@/lib/term-label"

import {
  programKeys,
  saveProgramBlock,
  type ProgramBlock,
  type ProgramBlockInput,
  type TermProgram,
} from "@/features/program/api/program"
import { overlapping, toMinutes } from "@/features/program/lib/calendar"
import { daysOfTerm } from "@/features/program/lib/days"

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

type ProgramBlockFormInput = {
  eventId: string
  term: TermProgram
  block?: ProgramBlock
  defaultDate: string
  defaultTimes?: Pick<Values, "startTime" | "endTime">
  onClose: () => void
}

export function useProgramBlockForm({
  eventId,
  term,
  block,
  defaultDate,
  defaultTimes,
  onClose,
}: ProgramBlockFormInput) {
  const { t } = useTranslation("program")
  const client = useQueryClient()
  const [isOptionsOpen, setOptionsOpen] = useState([block?.place, block?.description].some(Boolean))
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

  const updateEndTime = (time: string) => {
    if (TIME.test(time) && form.getValues("endTime") <= time) {
      form.setValue("endTime", hourAfter(time))
    }
  }

  return {
    form,
    submit,
    options,
    isOptionsOpen,
    setOptionsOpen,
    clashes,
    isPending,
    updateEndTime,
    error: mutation.error,
  }
}
