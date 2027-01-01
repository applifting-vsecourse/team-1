import type { FieldErrors } from "react-hook-form"
import { describe, expect, it } from "vitest"

import { countErrors } from "@/features/application-form/components/ApplicationForm/lib/count-errors"

describe("countErrors", () => {
  it("is zero without errors", () => {
    expect(countErrors(undefined)).toBe(0)
    expect(countErrors({})).toBe(0)
  })

  it("counts every leaf with a message, however deep", () => {
    const errors: FieldErrors<{
      email: string
      participants: { firstName: string; lastName: string }[]
    }> = {
      email: { type: "custom", message: "e-mail" },
      participants: [
        { firstName: { type: "custom", message: "name" } },
        { lastName: { type: "custom", message: "surname" } },
      ],
    }
    expect(countErrors(errors)).toBe(3)
  })
})
