import { describe, expect, it } from "vitest"

import { healthFormState } from "@/features/health/lib/health-form"

const empty = { note: null, editable: true, noRestriction: false }
const stored = { note: "Asthma", editable: true, noRestriction: false }
const draft = { note: "", hasConsent: false, hasNone: false, isEditing: false }

describe("healthFormState", () => {
  it("needs the consent for a first note", () => {
    expect(healthFormState(empty, { ...draft, note: "Asthma" }).canSave).toBe(false)
    expect(healthFormState(empty, { ...draft, note: "Asthma", hasConsent: true }).canSave).toBe(
      true,
    )
  })

  it("saves „no restriction“ only when it is not saved yet", () => {
    expect(healthFormState(empty, { ...draft, hasNone: true }).canSave).toBe(true)
    expect(
      healthFormState({ ...empty, noRestriction: true }, { ...draft, hasNone: true }).canSave,
    ).toBe(false)
  })

  it("locks a stored note until a change is requested", () => {
    expect(healthFormState(stored, { ...draft, note: "Asthma" })).toMatchObject({
      isLocked: true,
      canSave: false,
    })
  })

  it("lets a stored note be cleared without the consent", () => {
    expect(healthFormState(stored, { ...draft, isEditing: true }).canSave).toBe(true)
  })

  it("closes the first entry once it is not editable", () => {
    expect(
      healthFormState(
        { ...empty, editable: false },
        { ...draft, note: "Asthma", hasConsent: true },
      ),
    ).toMatchObject({ isClosed: true, isLocked: true, canSave: false })
  })
})
