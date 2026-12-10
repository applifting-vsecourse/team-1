import { createHash } from "node:crypto"

export const PASSWORD_RESET_RAW_PREFIX = "reset-password:"
export const PASSWORD_RESET_HASH_PREFIX = "reset-password-sha256:"

/** The namespace stays readable so the user’s other reset links can be revoked together. */
export function hashPasswordResetIdentifier(identifier: string): Promise<string> {
  const digest = createHash("sha256").update(identifier).digest("hex")
  return Promise.resolve(`${PASSWORD_RESET_HASH_PREFIX}${digest}`)
}

/** Log the delivery error without logging a reset link, its token or the error’s stack. */
export function passwordResetFailureReason(error: unknown, token: string): string {
  if (!(error instanceof Error)) return "Unknown delivery failure"
  const reason = error.message.replace(/https?:\/\/[^\s]+/gi, "[link redacted]")
  return (token ? reason.split(token).join("[token redacted]") : reason)
    .replace(/[\r\n]/g, " ")
    .slice(0, 300)
}
