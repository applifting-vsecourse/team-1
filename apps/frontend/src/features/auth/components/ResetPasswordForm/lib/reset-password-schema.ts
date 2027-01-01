import { z } from "zod"

import { MIN_PASSWORD_LENGTH } from "@/features/auth/components/PasswordRule/PasswordRule"

const MAX_PASSWORD_LENGTH = 128

/** Lengths are checked on the trimmed value, the one sign-in will use. */
export const createResetPasswordSchema = (messages: {
  tooShort: string
  tooLong: string
  mismatch: string
}) =>
  z
    .object({
      password: z
        .string()
        .refine((password) => password.trim().length >= MIN_PASSWORD_LENGTH, messages.tooShort)
        .refine((password) => password.trim().length <= MAX_PASSWORD_LENGTH, messages.tooLong),
      confirmation: z.string(),
    })
    .refine(({ password, confirmation }) => password === confirmation, {
      path: ["confirmation"],
      message: messages.mismatch,
    })
