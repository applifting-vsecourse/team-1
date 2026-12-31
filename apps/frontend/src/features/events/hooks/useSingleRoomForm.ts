import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { apiErrorCode } from "@/lib/api-client"

import { saveRoom, type Room, type TermRooms } from "@/features/events/api/rooms"

/** The form as typed; the bed count is a text until it is checked. */
export type SingleRoomValues = {
  name: string
  capacity: string
  gender: "FEMALE" | "MALE"
  isIndividual: boolean
}

export function useSingleRoomForm({
  term,
  room,
  onClose,
  onSaved,
  onPendingChange,
}: {
  term: TermRooms
  room?: Room
  onClose: () => void
  onSaved: (addedName?: string) => Promise<void>
  onPendingChange: (isPending: boolean) => void
}) {
  const { t } = useTranslation("events")
  const schema = z.object({
    name: z
      .string()
      .trim()
      .min(1, t("rooms.nameRequired"))
      .max(100, t("rooms.nameTooLong"))
      .refine(
        (name) =>
          !term.rooms.some(
            (existing) =>
              existing.id !== room?.id && existing.name.toLowerCase() === name.toLowerCase(),
          ),
        t("rooms.nameTaken"),
      ),
    capacity: z
      .string()
      .refine((value) => /^\d+$/.test(value) && Number(value) >= 1, t("rooms.capacityError")),
    gender: z.enum(["FEMALE", "MALE"]),
    isIndividual: z.boolean(),
  })
  const form = useForm<SingleRoomValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: room?.name ?? "",
      capacity: room ? String(room.capacity) : "",
      gender: room?.gender ?? "FEMALE",
      isIndividual: room?.individual ?? false,
    },
  })
  const mutation = useMutation({
    mutationFn: async (values: SingleRoomValues) => {
      await saveRoom(
        term.eventId,
        term.termId,
        {
          name: values.name,
          capacity: Number(values.capacity),
          // An individual room has no gender.
          gender: term.roomMode === "GENDERED" && !values.isIndividual ? values.gender : null,
          individual: term.roomMode === "GENDERED" && values.isIndividual,
        },
        room?.id,
      )
    },
  })
  const submit = form.handleSubmit(async (values) => {
    onPendingChange(true)
    try {
      await mutation.mutateAsync(values)
    } catch (error) {
      if (apiErrorCode(error) === "ROOM_NAME_TAKEN") {
        form.setError("name", { message: t("rooms.nameTaken") }, { shouldFocus: true })
      }
      onPendingChange(false)
      return
    }
    try {
      await onSaved(room ? undefined : values.name)
      onClose()
    } finally {
      onPendingChange(false)
    }
  })
  const isPending = mutation.isPending || form.formState.isSubmitting
  const isIndividual = useWatch({ control: form.control, name: "isIndividual" })
  const error = apiErrorCode(mutation.error) === "ROOM_NAME_TAKEN" ? null : mutation.error
  return { form, submit, isPending, isIndividual, error }
}
