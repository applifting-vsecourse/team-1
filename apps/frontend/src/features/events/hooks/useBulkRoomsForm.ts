import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { notify } from "@/lib/notify"

import { createRoomsBulk, type BulkRoomsResult, type TermRooms } from "@/features/events/api/rooms"
import {
  BULK_MAX_NUMBER,
  BULK_ROOMS_MAX,
  formatNumbers,
  nextRoomNumber,
} from "@/features/events/lib/bulk-rooms"

const toInt = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : Number.NaN)
const inRange = (value: string, min: number, max: number) => {
  const number = toInt(value)
  return number >= min && number <= max
}
/** A blank count of a gendered term means none. */
const toCount = (value: string) => (value.trim() === "" ? 0 : toInt(value))

export function useBulkRoomsForm({
  term,
  onClose,
  onSaved,
  onPendingChange,
}: {
  term: TermRooms
  onClose: () => void
  /** Called after the rooms were created, so the list can refresh. */
  onSaved: () => Promise<void>
  onPendingChange?: (isPending: boolean) => void
}) {
  const { t } = useTranslation("events")
  const isGendered = term.roomMode === "GENDERED"
  const schema = z
    .object({
      count: z.string(),
      countFemale: z.string(),
      countMale: z.string(),
      capacity: z
        .string()
        .refine((value) => /^\d+$/.test(value) && Number(value) >= 1, t("rooms.capacityError")),
      firstNumber: z.string(),
    })
    .superRefine((values, ctx) => {
      const issue = (path: string, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message })
      let total: number
      if (isGendered) {
        for (const name of ["countFemale", "countMale"] as const) {
          const value = values[name].trim()
          if (value !== "" && !inRange(value, 0, BULK_ROOMS_MAX)) {
            issue(name, t("rooms.bulk.countGenderError", { max: BULK_ROOMS_MAX }))
          }
        }
        total = toCount(values.countFemale) + toCount(values.countMale)
        if (total > BULK_ROOMS_MAX) {
          issue("countFemale", t("rooms.bulk.countSumMaxError", { max: BULK_ROOMS_MAX }))
        } else if (!(total >= 1)) {
          issue("countFemale", t("rooms.bulk.countSumError"))
        }
      } else {
        total = toInt(values.count)
        if (!inRange(values.count, 1, BULK_ROOMS_MAX)) {
          issue("count", t("rooms.bulk.countError", { max: BULK_ROOMS_MAX }))
        }
      }
      const first = toInt(values.firstNumber)
      if (!(first >= 1 && (Number.isNaN(total) || first + total - 1 <= BULK_MAX_NUMBER))) {
        issue("firstNumber", t("rooms.bulk.firstNumberError"))
      }
    })
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      count: "",
      countFemale: "",
      countMale: "",
      capacity: "",
      firstNumber: String(nextRoomNumber(term.rooms)),
    },
  })
  const summarize = (result: BulkRoomsResult) =>
    result.skipped.length
      ? t("rooms.bulk.createdSkipped", {
          rooms: t("rooms.roomCount", { count: result.created.length }),
          skipped: t("rooms.roomCount", { count: result.skipped.length }),
          names: formatNumbers(result.skipped),
        })
      : t("rooms.bulk.created", { rooms: t("rooms.roomCount", { count: result.created.length }) })
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      createRoomsBulk(
        term.eventId,
        term.termId,
        isGendered
          ? {
              countFemale: toCount(values.countFemale),
              countMale: toCount(values.countMale),
              capacity: Number(values.capacity),
              firstNumber: Number(values.firstNumber),
            }
          : {
              count: toInt(values.count),
              capacity: Number(values.capacity),
              firstNumber: Number(values.firstNumber),
            },
      ),
  })
  const submit = form.handleSubmit(async (values) => {
    onPendingChange?.(true)
    try {
      let result: BulkRoomsResult
      try {
        result = await mutation.mutateAsync(values)
      } catch {
        return
      }
      await onSaved()
      const notifyResult = result.skipped.length ? notify.warning : notify.success
      notifyResult(summarize(result))
      onClose()
    } finally {
      onPendingChange?.(false)
    }
  })
  const isPending = mutation.isPending || form.formState.isSubmitting
  const [count, countFemale, countMale, capacity, firstNumber] = useWatch({
    control: form.control,
    name: ["count", "countFemale", "countMale", "capacity", "firstNumber"],
  })
  const female = isGendered ? toCount(countFemale) : 0
  const male = isGendered ? toCount(countMale) : 0
  const total = isGendered ? female + male : toInt(count)
  const first = toInt(firstNumber)
  const isPreviewable =
    inRange(String(total), 1, BULK_ROOMS_MAX) &&
    inRange(capacity, 1, Number.MAX_SAFE_INTEGER) &&
    first >= 1 &&
    first + total - 1 <= BULK_MAX_NUMBER
  const range = (from: number, size: number) =>
    size === 1 ? String(from) : `${from}–${from + size - 1}`
  const counts = (size: number) => ({
    rooms: t("rooms.roomCount", { count: size }),
    beds: t("rooms.beds", { count: size * toInt(capacity) }),
  })
  const countFields = isGendered
    ? ([
        ["countFemale", "rooms.bulk.countFemale"],
        ["countMale", "rooms.bulk.countMale"],
      ] as const)
    : ([["count", "rooms.bulk.count"]] as const)
  return {
    form,
    submit,
    error: mutation.error,
    isPending,
    isGendered,
    isPreviewable,
    countFields,
    female,
    male,
    total,
    first,
    range,
    counts,
  }
}
