import { describe, expect, it } from "vitest"

import type { EditableApplication } from "@/features/participant/api/applicationEdit"
import {
  changedFields,
  toFormValues,
} from "@/features/participant/components/EditApplicationForm/lib/edit-changes"

const initial: EditableApplication = {
  id: "a1",
  eventName: "Camp",
  firstName: "Jana",
  lastName: "Nováková",
  birthDate: "2005-03-14",
  phone: null,
  pronouns: null,
  individualAccommodation: false,
  accommodationRequest: null,
  history: [],
}

describe("changedFields", () => {
  it("sees nothing in the untouched form, whitespace and a hidden note included", () => {
    const values = {
      ...toFormValues(initial),
      firstName: " Jana ",
      pronouns: "  ",
      accommodationRequest: "typed, then unticked",
    }
    expect(Object.values(changedFields(initial, values))).not.toContain(true)
  })

  it("reports the ticked box as a change of accommodation", () => {
    const values = { ...toFormValues(initial), individualAccommodation: true }
    expect(changedFields(initial, values)).toMatchObject({
      accommodationRequest: true,
      phone: false,
    })
  })
})
