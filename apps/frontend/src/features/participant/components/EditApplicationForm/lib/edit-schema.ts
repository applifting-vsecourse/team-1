import type { Control } from "react-hook-form"
import type { z } from "zod"

import { createParticipantSchema, phoneSchema } from "@/lib/participant-schema"

type Messages = {
  birthDateInvalid: string
  accommodationRequestTooLong: string
  phoneInvalid: string
}

/** The fields a participant may change; the limits are those of the application form. */
export const createEditSchema = ({ phoneInvalid, ...messages }: Messages) =>
  createParticipantSchema(messages).safeExtend({ phone: phoneSchema(phoneInvalid) })

export type EditFormInput = z.input<ReturnType<typeof createEditSchema>>
export type EditFormOutput = z.output<ReturnType<typeof createEditSchema>>
export type EditFormControl = Control<EditFormInput, unknown, EditFormOutput>
