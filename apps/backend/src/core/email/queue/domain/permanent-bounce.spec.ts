import { decideBounce, permanentBounce } from "./permanent-bounce"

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

describe("decideBounce", () => {
  const providerMessageId = event.data.email_id
  const sent = { id: "job", status: "SENT", providerMessageId }
  const bounce = { providerMessageId, returnedAt: new Date(event.created_at) }

  it("returns the matching sent message and notifies the organizers", () => {
    expect(decideBounce(sent, bounce, receivedAt)).toEqual({
      kind: "record",
      change: { id: sent.id, status: "RETURNED", ...bounce },
      notice: expect.objectContaining({ type: "EMAIL_DELIVERY" }),
    })
  })

  it.each(["PENDING", "SENDING"])("waits for the worker while the job is %s", (status) => {
    const job = { ...sent, status, providerMessageId: null }
    expect(decideBounce(job, { ...bounce, jobId: job.id }, receivedAt).kind).toBe("retry")
  })

  it.each(["FAILED", "UNCERTAIN", "RETURNED"])("does not change %s", (status) => {
    expect(decideBounce({ ...sent, status }, bounce, receivedAt).kind).toBe("ignore")
  })

  it("ignores unknown jobs and messages with a different provider ID", () => {
    expect(decideBounce(null, bounce, receivedAt).kind).toBe("ignore")
    const other = { ...bounce, jobId: sent.id, providerMessageId: "other" }
    expect(decideBounce(sent, other, receivedAt).kind).toBe("ignore")
  })

  it("records an expired bounce without sending a notification", () => {
    const old = { ...bounce, returnedAt: new Date("2026-11-24T10:59:59.999Z") }
    expect(decideBounce(sent, old, receivedAt)).toMatchObject({ kind: "record", notice: null })
  })
})
