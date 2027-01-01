import { describe, expect, it } from "vitest"

import type { Substitute, SubstituteList } from "@/features/event-overview/api/substitutes"
import { substituteQueues } from "@/features/event-overview/lib/substitutes"

const item = (
  applicationId: string,
  gender: Substitute["gender"],
  position: number,
): Substitute => ({
  applicationId,
  number: position,
  firstName: "Adam",
  lastName: "Test",
  birthDate: "2011-05-04",
  gender,
  email: `${applicationId}@example.com`,
  submittedAt: "2027-03-10T09:10:00Z",
  position,
  priceCzk: 4900,
  isProposed: false,
})
const list = (overrides: Partial<SubstituteList>): SubstituteList => ({
  termId: "t1",
  evaluationMode: "MANUAL",
  roomMode: "GENDERED",
  freeBeds: { FEMALE: 2, MALE: 1 },
  items: [item("a1", "FEMALE", 1), item("a2", "MALE", 1), item("a3", "FEMALE", 2)],
  ...overrides,
})

describe("substituteQueues", () => {
  it("splits gendered rooms into the men's and the women's queue with their own beds", () => {
    const queues = substituteQueues(list({}))
    expect(queues.map(({ kind, freeBeds }) => [kind, freeBeds])).toEqual([
      ["Male", 1],
      ["Female", 2],
    ])
    expect(queues[1]?.items.map(({ applicationId }) => applicationId)).toEqual(["a1", "a3"])
  })

  it("leaves out a queue nobody waits in", () => {
    const queues = substituteQueues(list({ items: [item("a1", "FEMALE", 1)] }))
    expect(queues.map(({ kind }) => kind)).toEqual(["Female"])
  })

  it("keeps one queue in shared rooms", () => {
    const queues = substituteQueues(list({ roomMode: "SHARED", freeBeds: { FEMALE: 3, MALE: 3 } }))
    expect(queues).toHaveLength(1)
    expect(queues[0]).toMatchObject({ kind: "Shared", freeBeds: 3 })
  })
})
