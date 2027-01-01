import { describe, expect, it } from "vitest"

import {
  toEditApplicationInput,
  type ParticipantEditValues,
} from "@/features/event-overview/components/ParticipantEditDialog/lib/participant-edit"

const values: ParticipantEditValues = {
  firstName: "Eva",
  lastName: "Nováková",
  pronouns: "",
  birthDate: "2010-05-15",
  phone: " +420 777 123 456 ",
  individualAccommodation: false,
  accommodationRequest: "a note left from before",
}

describe("toEditApplicationInput", () => {
  it("sends the pronouns only when they changed", () => {
    expect(toEditApplicationInput(values, { pronouns: null })).not.toHaveProperty("pronouns")
    expect(toEditApplicationInput(values, { pronouns: "ona/její" })).toHaveProperty("pronouns")
    expect(
      toEditApplicationInput({ ...values, pronouns: "oni/jejich" }, { pronouns: null }).pronouns,
    ).toBe("oni/jejich")
  })

  it("drops the note without the request and an empty note with it", () => {
    expect(toEditApplicationInput(values, { pronouns: null }).accommodationRequest).toBeNull()
    expect(
      toEditApplicationInput(
        { ...values, individualAccommodation: true, accommodationRequest: " " },
        { pronouns: null },
      ).accommodationRequest,
    ).toBeNull()
  })

  it("normalizes the phone", () => {
    expect(toEditApplicationInput(values, { pronouns: null }).phone).toBe("+420777123456")
  })
})
