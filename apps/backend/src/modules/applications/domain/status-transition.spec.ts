import {
  ApplicationListDecisionSnapshot,
  canChange,
  canChangeManually,
  changeEmailKind,
  exceedsCapacityWhenConfirmed,
  manualStatusTargets,
  manualTargets,
  rejectApplicationListDecision,
  rejectStatusChange,
  StatusChangeSnapshot,
} from "./status-transition"

describe("manual status transitions (US-28)", () => {
  it("lets the organizer confirm or cancel a waitlisted application", () => {
    expect(manualTargets("WAITLISTED")).toEqual(["CONFIRMED", "CANCELLED"])
  })

  it("lets the organizer move a confirmed application to the waitlist or cancel it", () => {
    expect(manualTargets("CONFIRMED")).toEqual(["WAITLISTED", "CANCELLED"])
  })

  it("lets the organizer decide an application to evaluate and never leads back to it (US-102)", () => {
    expect(manualTargets("TO_EVALUATE")).toEqual(["CONFIRMED", "WAITLISTED", "CANCELLED"])
    for (const from of ["WAITLISTED", "CONFIRMED", "CANCELLED"] as const) {
      expect(canChangeManually(from, "TO_EVALUATE")).toBe(false)
    }
  })

  it("leaves an application to evaluate alone for the system", () => {
    expect(canChange("SYSTEM", "TO_EVALUATE", "CANCELLED")).toBe(false)
  })

  it("treats a cancelled application as terminal", () => {
    expect(manualTargets("CANCELLED")).toEqual([])
    expect(canChangeManually("CANCELLED", "CONFIRMED")).toBe(false)
  })

  it("lists exactly the targets that canChangeManually accepts", () => {
    for (const from of ["TO_EVALUATE", "WAITLISTED", "CONFIRMED", "CANCELLED"] as const) {
      for (const to of ["TO_EVALUATE", "WAITLISTED", "CONFIRMED", "CANCELLED"] as const) {
        expect(canChangeManually(from, to)).toBe(manualTargets(from).includes(to))
      }
    }
  })

  it("does not allow a change to the same status", () => {
    expect(canChangeManually("CONFIRMED", "CONFIRMED")).toBe(false)
    expect(canChangeManually("WAITLISTED", "WAITLISTED")).toBe(false)
  })
})

describe("system transitions (US-106)", () => {
  it("lets the system cancel or confirm a waitlisted application and nothing else", () => {
    expect(canChange("SYSTEM", "WAITLISTED", "CANCELLED")).toBe(true)
    // US-31: the system fills a freed bed in the automatic evaluation mode.
    expect(canChange("SYSTEM", "WAITLISTED", "CONFIRMED")).toBe(true)
    expect(canChange("SYSTEM", "TO_EVALUATE", "CONFIRMED")).toBe(false)
    expect(canChange("SYSTEM", "CANCELLED", "CONFIRMED")).toBe(false)
    expect(canChange("SYSTEM", "CONFIRMED", "CANCELLED")).toBe(false)
    expect(canChange("SYSTEM", "CANCELLED", "CANCELLED")).toBe(false)
  })

  it("rejects a system cancellation of an application confirmed meanwhile", () => {
    const snapshot: StatusChangeSnapshot = {
      owedCzk: 1000,
      status: "CONFIRMED",
      gender: "FEMALE",
      rooms: [],
      confirmedGenders: [],
    }
    expect(rejectStatusChange(snapshot, "CANCELLED", false, "SYSTEM")).toBe(
      "INVALID_STATUS_TRANSITION",
    )
    expect(rejectStatusChange(snapshot, "CANCELLED", false, "ORGANIZER")).toBeNull()
  })

  it("lets the system confirm a waitlisted application only into a free bed (US-31)", () => {
    const snapshot = (confirmedGenders: StatusChangeSnapshot["confirmedGenders"]) =>
      ({
        status: "WAITLISTED",
        owedCzk: 0,
        gender: "MALE",
        rooms: [{ capacity: 1, extraBeds: 0, gender: "MALE" }],
        confirmedGenders,
      }) satisfies StatusChangeSnapshot
    expect(rejectStatusChange(snapshot([]), "CONFIRMED", false, "SYSTEM")).toBeNull()
    expect(rejectStatusChange(snapshot(["MALE"]), "CONFIRMED", false, "SYSTEM")).toBe(
      "CAPACITY_EXCEEDED",
    )
  })

  it("picks e-mail no. 6 only for the system cancelling a waitlisted application", () => {
    expect(changeEmailKind("CANCELLED", "WAITLISTED", "SYSTEM")).toBe("NO_BED_FREED")
    expect(changeEmailKind("CANCELLED", "WAITLISTED", "ORGANIZER")).toBe("CANCELLED_BY_ORGANIZER")
    expect(changeEmailKind("CANCELLED", "CONFIRMED", "SYSTEM")).toBe("REJECTED")
  })
})

describe("exceedsCapacityWhenConfirmed", () => {
  it("is false while a bed of the gender is free", () => {
    expect(exceedsCapacityWhenConfirmed("FEMALE", { FEMALE: 1, MALE: 0 })).toBe(false)
  })

  it("is true when no bed of the gender is free, also when already overbooked", () => {
    expect(exceedsCapacityWhenConfirmed("MALE", { FEMALE: 3, MALE: 0 })).toBe(true)
    expect(exceedsCapacityWhenConfirmed("MALE", { FEMALE: 3, MALE: -2 })).toBe(true)
  })
})

describe("changeEmailKind", () => {
  it.each([
    ["no. 2", "CONFIRMED", "TO_EVALUATE", "ORGANIZER", "CONFIRMED"],
    ["no. 3", "WAITLISTED", "TO_EVALUATE", "ORGANIZER", "WAITLISTED"],
    ["no. 4", "CANCELLED", "TO_EVALUATE", "ORGANIZER", "REJECTED"],
    ["no. 5", "CONFIRMED", "WAITLISTED", "ORGANIZER", "CONFIRMED_FROM_WAITLIST"],
    ["no. 6", "CANCELLED", "WAITLISTED", "SYSTEM", "NO_BED_FREED"],
    ["no. 9, 10", "CANCELLED", "CONFIRMED", "ORGANIZER", "REJECTED"],
    ["no. 13", "WAITLISTED", "CONFIRMED", "ORGANIZER", "WAITLISTED_AFTER_CONFIRMED"],
    ["no. 14", "CANCELLED", "WAITLISTED", "ORGANIZER", "CANCELLED_BY_ORGANIZER"],
  ] as const)("EMAILY.md %s maps to its own kind", (_row, to, from, actor, kind) => {
    expect(changeEmailKind(to, from, actor)).toBe(kind)
  })

  it("falls back to the plain kinds without a previous status", () => {
    expect(changeEmailKind("CONFIRMED")).toBe("CONFIRMED")
    expect(changeEmailKind("WAITLISTED")).toBe("WAITLISTED")
    expect(changeEmailKind("CANCELLED")).toBe("REJECTED")
  })
})

describe("rejectStatusChange", () => {
  const snapshot = (overrides: Partial<StatusChangeSnapshot> = {}): StatusChangeSnapshot => ({
    owedCzk: 1000,
    status: "WAITLISTED",
    gender: "FEMALE",
    rooms: [{ capacity: 1, extraBeds: 0, gender: "FEMALE" }],
    confirmedGenders: [],
    ...overrides,
  })

  it("allows a confirmation into a free bed", () => {
    expect(rejectStatusChange(snapshot(), "CONFIRMED", false)).toBeNull()
  })

  it("rejects a confirmation beyond the free beds unless the organizer confirms knowingly", () => {
    const full = snapshot({ confirmedGenders: ["FEMALE"] })
    expect(rejectStatusChange(full, "CONFIRMED", false)).toBe("CAPACITY_EXCEEDED")
    expect(rejectStatusChange(full, "CONFIRMED", true)).toBeNull()
  })

  it("counts shared rooms as one pool for all genders", () => {
    const shared = snapshot({
      rooms: [{ capacity: 1, extraBeds: 0, gender: null }],
      confirmedGenders: ["MALE"],
    })
    expect(rejectStatusChange(shared, "CONFIRMED", false)).toBe("CAPACITY_EXCEEDED")
  })

  it("rejects a change the diagram does not have before looking at capacity", () => {
    expect(rejectStatusChange(snapshot({ status: "CANCELLED" }), "CONFIRMED", true)).toBe(
      "INVALID_STATUS_TRANSITION",
    )
  })

  it("does not check capacity for a cancellation or a move to the waitlist", () => {
    const full = snapshot({ status: "CONFIRMED", confirmedGenders: ["FEMALE", "FEMALE"] })
    expect(rejectStatusChange(full, "CANCELLED", false)).toBeNull()
    expect(rejectStatusChange(full, "WAITLISTED", false)).toBeNull()
  })
})

describe("D-077", () => {
  it.each([0, -100, -1000])("rejects waitlisting a settled term with balance %s", (owedCzk) => {
    expect(manualStatusTargets("CONFIRMED", owedCzk)).not.toContain("WAITLISTED")
    expect(
      rejectStatusChange(
        { status: "CONFIRMED", owedCzk, gender: "FEMALE", rooms: [], confirmedGenders: [] },
        "WAITLISTED",
        true,
      ),
    ).toBe("INVALID_STATUS_TRANSITION")
  })
  it("allows moving a partially paid term with debt to the waitlist", () => {
    expect(manualStatusTargets("CONFIRMED", 1)).toContain("WAITLISTED")
  })
})

it("keeps archived terms terminal and unavailable as a manual target (US-109)", () => {
  expect(manualTargets("ARCHIVED")).toEqual([])
  for (const target of [
    "CONFIRMED",
    "CANCELLED",
    "WAITLISTED",
    "TO_EVALUATE",
    "ARCHIVED",
  ] as const) {
    expect(canChange("SYSTEM", "ARCHIVED", target)).toBe(false)
    expect(canChangeManually("ARCHIVED", target)).toBe(false)
    expect(canChangeManually(target, "ARCHIVED")).toBe(false)
  }
})

describe("application list decisions", () => {
  const snapshot: ApplicationListDecisionSnapshot = {
    evaluationMode: "MANUAL",
    cancelledAt: null,
    startsOn: new Date("2028-07-19"),
    status: "WAITLISTED",
    owedCzk: 0,
    gender: "FEMALE",
    rooms: [{ capacity: 1, extraBeds: 0, gender: "FEMALE" }],
    confirmedGenders: [],
  }
  const now = new Date("2028-07-18T21:59:59Z")
  const confirm = {
    to: "CONFIRMED",
    expectedFrom: "WAITLISTED",
    isOverCapacityConfirmed: false,
  } as const

  it("only confirms a substitute with an available bed before the first day in Prague", () => {
    expect(rejectApplicationListDecision(snapshot, confirm, now)).toBeNull()
    expect(rejectApplicationListDecision(snapshot, confirm, new Date("2028-07-18T22:00:00Z"))).toBe(
      "INVALID_STATUS_TRANSITION",
    )
    expect(
      rejectApplicationListDecision(
        { ...snapshot, confirmedGenders: ["FEMALE"] },
        { ...confirm, isOverCapacityConfirmed: true },
        now,
      ),
    ).toBe("CAPACITY_EXCEEDED")
  })

  it("rejects automatic evaluation, cancelled terms and changes based on a stale status", () => {
    for (const change of [
      { evaluationMode: "AUTOMATIC" } as const,
      { cancelledAt: now },
      { status: "TO_EVALUATE" } as const,
    ]) {
      expect(rejectApplicationListDecision({ ...snapshot, ...change }, confirm, now)).toBe(
        "INVALID_STATUS_TRANSITION",
      )
    }
    expect(rejectApplicationListDecision(snapshot, { ...confirm, to: "CANCELLED" }, now)).toBe(
      "INVALID_STATUS_TRANSITION",
    )
  })

  it("requires explicit consent to confirm an unevaluated application beyond capacity", () => {
    const pending: ApplicationListDecisionSnapshot = {
      ...snapshot,
      status: "TO_EVALUATE",
      confirmedGenders: ["FEMALE"],
    }
    const command = { ...confirm, expectedFrom: "TO_EVALUATE" } as const
    expect(rejectApplicationListDecision(pending, command, now)).toBe("CAPACITY_EXCEEDED")
    expect(
      rejectApplicationListDecision(pending, { ...command, isOverCapacityConfirmed: true }, now),
    ).toBeNull()
  })
})
