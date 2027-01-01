import { describe, expect, it } from "vitest"

import { createResetPasswordSchema } from "@/features/auth/components/ResetPasswordForm/lib/reset-password-schema"

const schema = createResetPasswordSchema({ tooShort: "short", tooLong: "long", mismatch: "differ" })
const errorsOf = (password: string, confirmation = password) =>
  schema.safeParse({ password, confirmation }).error?.issues.map((issue) => issue.message) ?? []

describe("createResetPasswordSchema", () => {
  it("accepts 8 to 128 characters repeated exactly", () => {
    expect(errorsOf("a".repeat(8))).toEqual([])
    expect(errorsOf("a".repeat(128))).toEqual([])
  })

  it("measures the trimmed password", () => {
    expect(errorsOf("  abcdefg  ")).toEqual(["short"])
    expect(errorsOf("a".repeat(129))).toEqual(["long"])
  })

  it("requires the same confirmation", () => {
    expect(errorsOf("abcdefgh", "abcdefgi")).toEqual(["differ"])
  })
})
