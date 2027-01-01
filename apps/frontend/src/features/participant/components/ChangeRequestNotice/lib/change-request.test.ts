import { describe, expect, it } from "vitest"

import type { ChangeRequest } from "@/features/participant/api/changeRequests"
import {
  describeRequest,
  termLabels,
} from "@/features/participant/components/ChangeRequestNotice/lib/change-request"

const request = (requestedTermIds: string[]): ChangeRequest => ({
  id: "r1",
  applicationId: "a1",
  eventId: "e1",
  participantName: "Jana Nováková",
  participantGender: "FEMALE",
  status: "PENDING",
  currentTermIds: ["t1", "t2"],
  requestedTermIds,
  terms: [
    { id: "t1", name: "One", startsOn: "2027-07-04", endsOn: "2027-07-10", priceCzk: 100 },
    { id: "t2", name: "Two", startsOn: "2027-07-11", endsOn: "2027-07-17", priceCzk: 100 },
  ],
  rejectionReason: null,
  createdAt: "2027-01-01T10:00:00.000Z",
  reviewedAt: null,
})

describe("describeRequest", () => {
  it("tells a change from a partial and a whole cancellation", () => {
    expect(describeRequest(request(["t1", "t3"]))).toMatchObject({
      removedIds: ["t2"],
      addedIds: ["t3"],
      isCancel: false,
    })
    expect(describeRequest(request(["t1"]))).toMatchObject({
      isCancel: true,
      isWholeApplication: false,
    })
    expect(describeRequest(request([])).isWholeApplication).toBe(true)
  })
})

describe("termLabels", () => {
  it("joins the known terms in the order of the ids", () => {
    expect(termLabels(request([]), ["t2", "x", "t1"], (term) => term.name ?? "")).toBe("Two, One")
  })
})
