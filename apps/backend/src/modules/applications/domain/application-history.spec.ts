import { ApplicationHistorySource, buildApplicationHistory } from "./application-history"

const day = (iso: string) => new Date(`${iso}T10:00:00Z`)

const source: ApplicationHistorySource = {
  applicantEmail: "jana@example.com",
  applicantName: null,
  createdAt: day("2026-11-03"),
  statusChanges: [
    {
      id: "c1",
      termId: "t1",
      termName: null,
      startsOn: new Date("2027-07-12"),
      endsOn: new Date("2027-07-19"),
      fromStatus: "TO_EVALUATE",
      toStatus: "CONFIRMED",
      changedByName: null,
      changedAt: day("2026-11-03"),
    },
  ],
  edits: [],
  cancellationFees: [],
  terms: [
    { id: "t1", name: null, startsOn: new Date("2027-07-12"), endsOn: new Date("2027-07-19") },
  ],
  paymentRows: [
    {
      receiptId: "r1",
      correctsReceiptId: null,
      amountCzk: 1000,
      recordedByName: "Jakub Kafka",
      createdAt: day("2026-11-04"),
      cancelledAt: null,
      cancelledByName: null,
    },
    {
      receiptId: "r1",
      correctsReceiptId: null,
      amountCzk: 1000,
      recordedByName: "Jakub Kafka",
      createdAt: day("2026-11-04"),
      cancelledAt: null,
      cancelledByName: null,
    },
    {
      receiptId: "r2",
      correctsReceiptId: "r0",
      amountCzk: -500,
      recordedByName: "Jakub Kafka",
      createdAt: day("2026-11-05"),
      cancelledAt: day("2026-11-06"),
      cancelledByName: null,
    },
  ],
}

describe("buildApplicationHistory", () => {
  it("lists creation, status changes and receipts, newest first", () => {
    const history = buildApplicationHistory(source)
    expect(history.map((entry) => entry.kind)).toEqual([
      "PAYMENT_CANCELLED",
      "PAYMENT",
      "PAYMENT",
      "STATUS_CHANGE",
      "APPLICATION_CREATED",
    ])
  })

  it("combines manual creation across terms and keeps the later status change", () => {
    const term = {
      termId: "t1",
      termName: "First term",
      startsOn: new Date("2027-07-12"),
      endsOn: new Date("2027-07-19"),
    }
    const createdAt = new Date("2026-11-03T10:05:00Z")
    const updatedAt = day("2026-11-04")
    const history = buildApplicationHistory({
      ...source,
      paymentRows: [],
      statusChanges: [
        {
          ...term,
          id: "created-first",
          fromStatus: "WAITLISTED",
          toStatus: "WAITLISTED",
          changedByName: "Eva Malá",
          changedAt: createdAt,
        },
        {
          termId: "t2",
          termName: "Second term",
          startsOn: new Date("2027-07-20"),
          endsOn: new Date("2027-07-27"),
          id: "created-second",
          fromStatus: "CONFIRMED",
          toStatus: "CONFIRMED",
          changedByName: "Eva Malá",
          changedAt: createdAt,
        },
        {
          ...term,
          id: "confirmed-first",
          fromStatus: "WAITLISTED",
          toStatus: "CONFIRMED",
          changedByName: "Jan Malý",
          changedAt: updatedAt,
        },
      ],
    })

    expect(history).toEqual([
      {
        id: "status-confirmed-first",
        kind: "STATUS_CHANGE",
        termName: term.termName,
        startsOn: term.startsOn,
        endsOn: term.endsOn,
        fromStatus: "WAITLISTED",
        toStatus: "CONFIRMED",
        author: "Jan Malý",
        at: updatedAt,
      },
      {
        id: "created",
        kind: "APPLICATION_CREATED",
        createdByOrganizer: true,
        author: "Eva Malá",
        at: createdAt,
      },
    ])
  })

  it("makes one entry of a receipt split over terms, with the total", () => {
    const payments = buildApplicationHistory(source).filter((entry) => entry.kind === "PAYMENT")
    expect(payments).toHaveLength(2)
    const split = payments.find((entry) => entry.id === "payment-r1")
    expect(split).toMatchObject({ amountCzk: 2000, author: "Jakub Kafka", isCancelled: false })
  })

  it("shows one cancellation for a split receipt and keeps the original recording", () => {
    const cancelledAt = day("2026-11-07")
    const history = buildApplicationHistory({
      ...source,
      paymentRows: source.paymentRows
        .filter((row) => row.receiptId === "r1")
        .map((row) => ({ ...row, cancelledAt, cancelledByName: "Eva Malá" })),
    })
    expect(history.slice(0, 2)).toEqual([
      {
        kind: "PAYMENT_CANCELLED",
        id: "payment-cancelled-r1",
        at: cancelledAt,
        author: "Eva Malá",
        amountCzk: 2000,
      },
      {
        kind: "PAYMENT",
        id: "payment-r1",
        at: day("2026-11-04"),
        author: "Jakub Kafka",
        amountCzk: 2000,
        isCorrection: false,
        isCancelled: true,
      },
    ])
  })

  it("keeps the refund sign and leaves the author unknown for a legacy cancellation", () => {
    expect(buildApplicationHistory(source)[0]).toEqual({
      kind: "PAYMENT_CANCELLED",
      id: "payment-cancelled-r2",
      at: day("2026-11-06"),
      author: null,
      amountCzk: -500,
    })
  })

  it("marks a refund, a correction and a cancelled receipt", () => {
    const refund = buildApplicationHistory(source).find((entry) => entry.id === "payment-r2")
    expect(refund).toMatchObject({ amountCzk: -500, isCorrection: true, isCancelled: true })
  })

  it("has no author for a change made by the system and the applicant for the creation", () => {
    const history = buildApplicationHistory(source)
    expect(history.find((entry) => entry.kind === "STATUS_CHANGE")?.author).toBeNull()
    expect(history.find((entry) => entry.kind === "APPLICATION_CREATED")?.author).toBe(
      "jana@example.com",
    )
  })

  it("names the applicant as the author of the creation when the name is known", () => {
    const history = buildApplicationHistory({ ...source, applicantName: "Jana Nováková" })
    expect(history.find((entry) => entry.kind === "APPLICATION_CREATED")?.author).toBe(
      "Jana Nováková",
    )
  })

  it("shows an edit with the changed fields, in a fixed order, before and after", () => {
    const history = buildApplicationHistory({
      ...source,
      edits: [
        {
          id: "e1",
          authorName: "Eva Malá",
          changedFields: ["phone", "lastName", "individualAccommodation"],
          before: { lastName: "Nowak", phone: null, individualAccommodation: false },
          after: { lastName: "Novák", phone: "+420777123456", individualAccommodation: true },
          changedAt: day("2026-11-17"),
        },
      ],
    })
    expect(history[0]).toMatchObject({
      kind: "EDIT",
      id: "edit-e1",
      author: "Eva Malá",
      changes: [
        { field: "lastName", from: "Nowak", to: "Novák" },
        { field: "phone", from: null, to: "+420777123456" },
        { field: "individualAccommodation", from: "false", to: "true" },
      ],
    })
  })

  it("lists no values of the accommodation note, only that it changed", () => {
    const history = buildApplicationHistory({
      ...source,
      edits: [
        {
          id: "e2",
          authorName: "Eva Malá",
          changedFields: ["accommodationRequest"],
          before: { accommodationRequest: "Old secret note" },
          after: { accommodationRequest: "New note" },
          changedAt: day("2026-11-18"),
        },
      ],
    })
    expect(history[0]).toEqual({
      kind: "EDIT",
      id: "edit-e2",
      at: day("2026-11-18"),
      author: "Eva Malá",
      changes: [{ field: "accommodationRequest" }],
    })
  })

  it("shows what an organizer wrote for the participant with the term and who", () => {
    const history = buildApplicationHistory({
      ...source,
      edits: [
        {
          id: "e3",
          authorName: "Eva Malá",
          changedFields: ["transport"],
          before: { value: null, termId: "t1" },
          after: { value: "Autobus", termId: "t1" },
          changedAt: day("2026-11-19"),
        },
        {
          id: "e4",
          authorName: "Eva Malá",
          changedFields: ["health"],
          before: { value: null, termId: null },
          after: { value: "WRITTEN", termId: null },
          changedAt: day("2026-11-20"),
        },
      ],
    })
    expect(history[1]).toMatchObject({
      kind: "LOGISTICS",
      author: "Eva Malá",
      field: "transport",
      from: null,
      to: "Autobus",
      term: { startsOn: new Date("2027-07-12") },
    })
    expect(history[0]).toMatchObject({
      kind: "LOGISTICS",
      field: "health",
      to: "WRITTEN",
      term: null,
    })
  })
})

describe("history of a kept amount", () => {
  it("lists every step, also after the income left the economics at zero", () => {
    const fee = (
      id: string,
      change: "WRITTEN" | "REFUNDED",
      amountCzk: number,
      balanceCzk: number,
      at: string,
    ) => ({
      id,
      change,
      amountCzk,
      balanceCzk,
      termName: null,
      startsOn: new Date("2027-07-12"),
      endsOn: new Date("2027-07-19"),
      createdByName: "Eva Malá",
      createdAt: day(at),
    })
    const entries = buildApplicationHistory({
      ...source,
      cancellationFees: [
        fee("f1", "WRITTEN", 2000, 2000, "2026-12-01"),
        fee("f2", "REFUNDED", 2000, 0, "2026-12-02"),
      ],
    }).filter((entry) => entry.kind === "CANCELLATION_FEE")
    expect(entries.map((entry) => entry.kind === "CANCELLATION_FEE" && entry.change)).toEqual([
      "REFUNDED",
      "WRITTEN",
    ])
  })
})
