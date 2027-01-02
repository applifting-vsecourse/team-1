import { StoredEvent, toOrganizerEvent } from "./organizer-event"

const stored: StoredEvent = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Letní kemp z. s.",
  organizationContactEmail: null,
  name: "Letní kemp 2027",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "token",
  createdAt: new Date("2027-01-01T10:00:00Z"),
  organizationEvents: { createdAt: new Date("2027-01-01"), events: [] },
  termCount: 0,
  termsWithoutRooms: 0,
  applicationCount: 0,
  billingStatus: "UNBILLED",
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  setupCompleted: false,
  registrationScheduleChanged: false,
  registrationLaunchBackfilled: false,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: new Date("2027-01-01T10:00:00Z"),
  registrationPausedAt: null,
  registrationPausedByName: null,
  registrationPauseNote: null,
  modules: { payments: true, documentsLogistics: true, economics: true },
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  startsOn: null,
  endsOn: null,
  terms: [],
}

const today = new Date("2027-07-05")
const term = (startsOn: string, endsOn: string) => ({
  id: startsOn,
  name: null,
  startsOn,
  endsOn,
  paymentDueOn: null,
  roomMode: "GENDERED" as const,
  roomCount: 1,
  capacity: 10,
  confirmedCount: 0,
})
const toView = (event: StoredEvent) => toOrganizerEvent(event, today, "2026-12-21T00:00:00Z")

describe("toOrganizerEvent", () => {
  it("is free and locked only for the organization's first event (D-322)", () => {
    const earlier = { id: "older", createdAt: new Date("2026-01-01T00:00:00Z") }
    const own = { id: stored.id, createdAt: stored.createdAt }

    expect(
      toView({ ...stored, organizationEvents: { ...stored.organizationEvents, events: [own] } }),
    ).toMatchObject({
      isFree: true,
      modulesLocked: true,
    })
    expect(
      toView({
        ...stored,
        organizationEvents: { ...stored.organizationEvents, events: [own, earlier] },
      }),
    ).toMatchObject({
      isFree: false,
      modulesLocked: false,
    })
  })

  it("reports a new event as closed and lists what is missing", () => {
    expect(toView(stored)).toMatchObject({
      applicationsOpen: false,
      missing: ["TERM"],
    })
  })

  it("keeps a launched application link available while every term has a room", () => {
    expect(toView({ ...stored, termCount: 2, termsWithoutRooms: 0 })).toMatchObject({
      applicationsOpen: true,
      missing: [],
    })
  })

  it("keeps a ready event unavailable until registration launches", () => {
    expect(toView({ ...stored, registrationLaunchedAt: null, termCount: 1 })).toMatchObject({
      applicationsOpen: false,
      missing: [],
    })
  })

  it("closes the link again while a newly added term has no room (US-99)", () => {
    expect(toView({ ...stored, termCount: 2, termsWithoutRooms: 1 })).toMatchObject({
      applicationsOpen: false,
      missing: ["ROOM"],
    })
  })

  it("keeps the link closed and lists the mode until the organizer chooses it (US-560)", () => {
    expect(toView({ ...stored, termCount: 2, evaluationModePending: true })).toMatchObject({
      applicationsOpen: false,
      missing: ["EVALUATION_MODE"],
    })
  })

  it("does not lock the evaluation mode when applications open, only with the first application (D-083)", () => {
    expect(toView(stored).evaluationModeLocked).toBe(false)
    expect(toView({ ...stored, termCount: 1, termsWithoutRooms: 0 })).toMatchObject({
      applicationsOpen: true,
      evaluationModeLocked: false,
    })
    expect(
      toView({ ...stored, termCount: 1, termsWithoutRooms: 0, applicationCount: 1 })
        .evaluationModeLocked,
    ).toBe(true)
  })

  it("keeps the evaluation mode locked after the setup was reduced", () => {
    expect(toView({ ...stored, applicationCount: 1 }).evaluationModeLocked).toBe(true)
  })

  it("closes registration once every term has started, the first day included (D-137, D-271)", () => {
    const event = { ...stored, termCount: 2, terms: [term("2027-07-01", "2027-07-10")] }
    expect(
      toView({ ...event, terms: [...event.terms, term("2027-07-05", "2027-07-11")] }),
    ).toMatchObject({ allTermsStarted: true, applicationsOpen: false, missing: [] })
    expect(
      toView({ ...event, terms: [...event.terms, term("2027-07-06", "2027-07-11")] }),
    ).toMatchObject({ allTermsStarted: false, applicationsOpen: true })
  })

  it("does not call an event without terms started", () => {
    expect(toView(stored).allTermsStarted).toBe(false)
  })
})
