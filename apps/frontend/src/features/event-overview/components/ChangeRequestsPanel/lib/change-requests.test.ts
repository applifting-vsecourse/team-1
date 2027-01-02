import i18n from "i18next"
import { describe, expect, it } from "vitest"

import { formatDateRange } from "@/lib/date"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import {
  requestCaption,
  requestedPlaces,
  requestSummary,
  reviewCapacity,
  termLabels,
} from "@/features/event-overview/components/ChangeRequestsPanel/lib/change-requests"

const t = i18n.getFixedT("en", "eventOverview")
const first = { id: "t1", name: null, startsOn: "2027-07-01", endsOn: "2027-07-07", priceCzk: 100 }
const second = { ...first, id: "t2", startsOn: "2027-07-08", endsOn: "2027-07-14" }
const request: EventChangeRequest = {
  id: "r1",
  applicationId: "a1",
  eventId: "e1",
  participantName: "Eva Test",
  participantGender: "FEMALE",
  currentTermIds: ["t1"],
  requestedTermIds: ["t2"],
  kind: "TERMS",
  currentHealthNote: null,
  requestedHealthNote: null,
  currentPriceCzk: 100,
  requestedPriceCzk: 100,
  status: "PENDING",
  rejectionReason: null,
  createdAt: "2027-05-01T10:00:00.000Z",
  reviewedAt: null,
  terms: [first, second],
}
const range = (term: typeof first) =>
  formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })

describe("change requests", () => {
  it("lists the dates of the known terms", () => {
    expect(termLabels(request, ["t1", "unknown", "t2"])).toBe(`${range(first)}, ${range(second)}`)
  })

  it("tells a change of terms, a cancellation and a health change apart", () => {
    const cancelled = { ...request, requestedTermIds: [] }
    expect(requestSummary(request, t)).toContain(range(second))
    expect(requestSummary(cancelled, t)).toBe(
      t("changeRequests.cancelSummary", { current: range(first) }),
    )
    expect(requestCaption(request, t)).toContain(t("changeRequests.changeType"))
    expect(requestCaption(cancelled, t)).toContain(t("changeRequests.cancelType"))
    expect(requestSummary({ ...cancelled, kind: "HEALTH" }, t)).toBe(
      t("changeRequests.healthSummary"),
    )
  })

  it("counts the free places of the participant's gender when the rooms are gendered", () => {
    const figures = { capacity: 5, confirmed: 3, free: 2, waitlisted: 0 }
    const term: TermOccupancy = {
      ...first,
      ...figures,
      roomMode: "GENDERED",
      roomCount: 2,
      byGender: { FEMALE: { ...figures, free: 1 }, MALE: figures },
    }
    expect(requestedPlaces({ ...request, requestedTermIds: ["t1", "t2"] }, [term])).toEqual([
      { id: "t2", free: undefined, gender: null },
    ])
    const target = { ...term, id: "t2" }
    expect(requestedPlaces(request, [target])).toEqual([{ id: "t2", gender: "FEMALE", free: 1 }])
    expect(requestedPlaces(request, [{ ...target, byGender: null }])).toEqual([
      { id: "t2", gender: null, free: 2 },
    ])
  })

  it("only needs occupancy when adding a term", () => {
    const failed = { status: "error", fetchStatus: "idle", data: undefined } as const
    const removal = { ...request, currentTermIds: ["t1", "t2"] }
    expect(reviewCapacity(removal, failed, false).state).toBe("ready")
    expect(reviewCapacity({ ...request, requestedTermIds: [] }, failed, false).state).toBe("ready")
    expect(reviewCapacity({ ...request, kind: "HEALTH" }, failed, false).state).toBe("ready")
  })

  it("treats a refresh paused while offline as unavailable", () => {
    const data = { eventId: "e1", terms: [] }
    const paused = { status: "success", fetchStatus: "paused", data } as const
    expect(reviewCapacity(request, paused, false)).toEqual({ state: "error", places: [] })
  })
})
