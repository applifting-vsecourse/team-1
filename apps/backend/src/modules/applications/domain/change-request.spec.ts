import { ApplicationChange } from "@/modules/participants/domain/submission-confirmation"
import {
  approvedTermChangeEmail,
  changeRequestStatusEmail,
  matchesApprovedTermChange,
  sameSelection,
  selectionPriceCzk,
  termChangeApprovalPolicy,
} from "./change-request"

describe("change request selection", () => {
  it("compares selected terms regardless of order", () => {
    expect(sameSelection(["first", "second"], ["second", "first"])).toBe(true)
    expect(sameSelection(["first"], ["second"])).toBe(false)
  })

  it("sums the prices supplied for the selected terms", () => {
    const terms = [
      { id: "first", priceCzk: 1200 },
      { id: "second", priceCzk: 2300 },
    ]
    expect(selectionPriceCzk(["second", "first"], terms)).toBe(3500)
    expect(selectionPriceCzk([], terms)).toBe(0)
  })

  it("keeps a request pending if the applicant's bed group is full", () => {
    expect(
      termChangeApprovalPolicy("AUTOMATIC", true, "MALE", [{ freePlaces: { FEMALE: 2, MALE: 0 } }]),
    ).toEqual({ evaluationMode: "AUTOMATIC", hasCapacity: false })
  })

  it("confirms an approved request even when the event uses manual evaluation", () => {
    expect(
      termChangeApprovalPolicy("MANUAL", true, "MALE", [{ freePlaces: { FEMALE: 0, MALE: 1 } }]),
    ).toEqual({ evaluationMode: "AUTOMATIC", hasCapacity: true })
    expect(
      termChangeApprovalPolicy("MANUAL", false, "MALE", [{ freePlaces: { FEMALE: 0, MALE: 0 } }]),
    ).toEqual({ evaluationMode: "MANUAL", hasCapacity: true })
  })
})

describe("changeRequestStatusEmail", () => {
  const request = {
    kind: "TERMS" as const,
    status: "PENDING" as const,
    email: "a@example.com",
    locale: "cs" as const,
    participantName: "Eva Nováková",
    eventName: "Letní kemp",
    rejectionReason: null,
  }

  it("announces a request that waits for the organizer", () => {
    expect(changeRequestStatusEmail(request)).toMatchObject({
      dedupeSuffix: "PENDING",
      email: { template: "CHANGE_REQUEST_STATUS", data: { status: "PENDING", reason: null } },
    })
  })

  it("carries the reason of a declined request", () => {
    expect(
      changeRequestStatusEmail({ ...request, status: "REJECTED", rejectionReason: "Full" }),
    ).toMatchObject({ dedupeSuffix: "REJECTED", email: { data: { reason: "Full" } } })
  })

  it.each([
    ["a health request", { kind: "HEALTH" as const }],
    ["an approval", { status: "APPROVED" as const }],
  ])("sends nothing for %s", (_name, overrides) => {
    expect(changeRequestStatusEmail({ ...request, ...overrides })).toBeNull()
  })
})

describe("approvedTermChangeEmail", () => {
  it.each(["CANCELLED", "TERMS_CHANGED"] as const)(
    "queues the original %s message under a key unique to the approval",
    (kind) => {
      const change: ApplicationChange = {
        email: "applicant@example.com",
        locale: "cs",
        eventName: "Letní kemp",
        organizationName: "Klub",
        bankAccount: "",
        kind,
        termName: "První termín",
        gender: "FEMALE",
        application: {
          number: 7,
          firstName: "Eva",
          lastName: "Nováková",
          accessToken: "test-token",
          terms: [{ name: "První termín", termNumber: 1, status: "CANCELLED", priceCzk: 1000 }],
        },
        isAmountChanged: false,
      }
      const request = { id: "request", eventId: "event", applicationId: "application" }

      expect(approvedTermChangeEmail("organization", request, change)).toEqual({
        organizationId: "organization",
        eventId: "event",
        applicationId: "application",
        dedupeKey: "change-request-status:request:APPROVED",
        template: "APPLICATION_CHANGE",
        recipient: change.email,
        locale: change.locale,
        data: {
          data: change,
          basis: { applicationId: "application", organizationId: "organization" },
        },
      })
    },
  )
})

describe("matchesApprovedTermChange", () => {
  const removed = { termNumber: 1, status: "CANCELLED", includedInChange: true } as const
  const confirmed = { termNumber: 2, status: "CONFIRMED" } as const
  const archived = { termNumber: 3, status: "ARCHIVED" } as const

  it("accepts the same active terms and announced cancellation in any order", () => {
    expect(
      matchesApprovedTermChange([removed, confirmed, archived], [archived, confirmed, removed]),
    ).toBe(true)
  })

  it.each([
    ["a cancellation", [removed, { ...confirmed, status: "CANCELLED" }]],
    ["a new active term", [removed, confirmed, { ...confirmed, termNumber: 4 }]],
    ["a replacement", [removed, { ...confirmed, termNumber: 4 }]],
    ["a status change", [removed, { ...confirmed, status: "WAITLISTED" }]],
    ["an archival", [removed, { ...confirmed, status: "ARCHIVED" }]],
  ] as const)("rejects an announcement overtaken by %s", (_name, current) => {
    expect(matchesApprovedTermChange([removed, confirmed], current)).toBe(false)
  })
})
