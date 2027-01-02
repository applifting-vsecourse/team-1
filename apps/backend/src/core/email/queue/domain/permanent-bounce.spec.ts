import { permanentBounce } from "./permanent-bounce"

const receivedAt = new Date("2026-12-24T11:00:00Z")
const event = {
  type: "email.bounced",
  created_at: "2026-12-24T10:00:00Z",
  data: {
    email_id: "provider-id",
    created_at: "2026-12-23T12:00:00Z",
    bounce: { type: "Permanent", subType: "General" },
  },
}

describe("permanentBounce", () => {
  it("takes the event time, even without the optional job tag", () => {
    expect(permanentBounce(event, receivedAt)).toEqual({
      providerMessageId: "provider-id",
      returnedAt: new Date(event.created_at),
    })
  })

  it("shows a return at once if the sender's clock is ahead", () => {
    const future = { ...event, created_at: "2026-12-24T11:00:02Z" }
    expect(permanentBounce(future, receivedAt)?.returnedAt).toEqual(receivedAt)
  })

  it.each([
    null,
    { ...event, created_at: "not a date" },
    { ...event, type: "email.complained" },
    { ...event, type: "email.delivery_delayed" },
    { ...event, data: { ...event.data, email_id: "" } },
    { ...event, data: { ...event.data, bounce: { type: "Transient" } } },
    { ...event, data: { ...event.data, bounce: { type: "Permanent", subType: "Suppressed" } } },
  ])("ignores incomplete and unrelated events (%#)", (other) => {
    expect(permanentBounce(other, receivedAt)).toBeNull()
  })
})
