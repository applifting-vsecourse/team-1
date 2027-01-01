import { describe, expect, it } from "vitest"

import {
  isValidBankAccount,
  isValidContactEmail,
} from "@/features/auth/components/OrganizationOnboarding/lib/organization-profile"

describe("isValidContactEmail", () => {
  it("accepts an address with surrounding spaces", () => {
    expect(isValidContactEmail(" info@lipno.example.cz ")).toBe(true)
    expect(isValidContactEmail("info@lipno")).toBe(false)
    expect(isValidContactEmail("")).toBe(false)
  })
})

describe("isValidBankAccount", () => {
  it("accepts a number with a bank code and an optional prefix", () => {
    expect(isValidBankAccount("2900123456/2010")).toBe(true)
    expect(isValidBankAccount(" 19-2000145399/0800 ")).toBe(true)
  })

  it("rejects a number without a bank code", () => {
    expect(isValidBankAccount("2900123456")).toBe(false)
    expect(isValidBankAccount("2900123456/20")).toBe(false)
  })
})
