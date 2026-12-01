import { z } from "zod"

import { authClient } from "@/features/auth/lib/auth-client"
import { AuthRequestError } from "@/features/auth/lib/auth-request-error"

const success = z.object({ status: z.literal(true) })

export class InvalidPasswordResetToken extends Error {}

export async function requestPasswordReset(email: string): Promise<void> {
  const { data, error } = await authClient.requestPasswordReset({ email })
  if (error) throw new AuthRequestError("Password reset request failed", error.status)
  success.parse(data)
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const { data, error } = await authClient.resetPassword({ token, newPassword })
  if (error?.code === "INVALID_TOKEN" || error?.code === "USER_NOT_FOUND") {
    throw new InvalidPasswordResetToken()
  }
  if (error) throw new AuthRequestError("Password reset failed", error.status)
  success.parse(data)
}
