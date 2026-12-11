import { decidePasswordResetCompletion } from "@/shared/auth/domain/password-reset"
import {
  hashPasswordResetIdentifier,
  PASSWORD_RESET_HASH_PREFIX,
  passwordResetFailureReason,
} from "@/shared/auth/password-reset/password-reset"

describe("password reset identifiers and logs", () => {
  it("uses a stable namespaced SHA-256 digest", async () => {
    const identifier = "reset-password:synthetic-token"
    const hash = await hashPasswordResetIdentifier(identifier)
    expect(hash).toMatch(new RegExp(`^${PASSWORD_RESET_HASH_PREFIX}[a-f0-9]{64}$`))
    expect(await hashPasswordResetIdentifier(identifier)).toBe(hash)
    expect(hash).not.toContain("synthetic-token")
  })

  it("keeps the failure message but removes the link, the token and line breaks", () => {
    const token = "synthetic-token"
    const error = new Error(
      `Provider refused: https://example.test/reset-password/${token}?callbackURL=destination\nID: ${token}`,
    )
    expect(passwordResetFailureReason(error, token)).toBe(
      "Provider refused: [link redacted] ID: [token redacted]",
    )
  })
})

describe("decidePasswordResetCompletion", () => {
  const account = { id: "organizer", email: "organizer@example.test" }

  it("requests verification of the address used for an unverified reset", () => {
    expect(decidePasswordResetCompletion({ ...account, emailVerified: false })).toEqual({
      userId: account.id,
      organizerEmailToVerify: account.email,
    })
  })

  it("only requests reset-token cleanup for an already verified account", () => {
    expect(decidePasswordResetCompletion({ ...account, emailVerified: true })).toEqual({
      userId: account.id,
      organizerEmailToVerify: undefined,
    })
  })
})
