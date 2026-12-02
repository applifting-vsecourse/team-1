import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  decideTermCancellation,
  TermCancellation,
  TermCancellationApplication,
  TermCancellationDecision,
  TermCancellationState,
} from "@/modules/applications/domain/term-cancellation"

const now = new Date("2027-06-01T10:00:00Z")
const input = { reason: "Areál není k dispozici", actorId: "organizer", now }

const application = (
  number: number,
  status: ApplicationTermStatus,
  overrides: Partial<TermCancellationApplication> = {},
): TermCancellationApplication => ({
  applicationTermId: `at-${number}`,
  status,
  applicationId: `a-${number}`,
  userId: null,
  email: `a${number}@example.com`,
  firstName: "Adam",
  lastName: `Zrušený${number}`,
  gender: "MALE",
  accessToken: `token-${number}`,
  locale: "cs",
  userLocale: null,
  firstApplicationLocale: null,
  ...overrides,
})

const state = (
  applications: TermCancellationApplication[],
  term: Partial<TermCancellationState["term"]> = {},
): TermCancellationState => ({
  organizationId: "org",
  eventId: "event",
  eventName: "Letní kemp",
  organizationName: "Letní kemp z. s.",
  term: {
    id: "term",
    name: null,
    startsOn: new Date("2027-07-12"),
    endsOn: new Date("2027-07-19"),
    cancelledAt: null,
    ...term,
  },
  applications,
})

const cancellationOf = (decision: TermCancellationDecision): TermCancellation => {
  if (decision.rejection) throw new Error(`rejected: ${decision.rejection}`)
  return decision.cancellation
}

describe("decideTermCancellation (US-131)", () => {
  it("refuses a term that is already cancelled", () => {
    const decision = decideTermCancellation(
      state([application(1, "CONFIRMED")], { cancelledAt: new Date("2027-05-01") }),
      input,
    )

    expect(decision).toEqual({ rejection: "TERM_CANCELLED" })
  })

  it("cancels every status except archived and leaves the cancelled ones alone", () => {
    const cancellation = cancellationOf(
      decideTermCancellation(
        state([
          application(1, "CONFIRMED"),
          application(2, "WAITLISTED"),
          application(3, "TO_EVALUATE"),
          application(4, "CANCELLED"),
          application(5, "ARCHIVED"),
        ]),
        input,
      ),
    )

    expect(cancellation).toMatchObject({ termId: "term", cancelledAt: now, reason: input.reason })
    expect(cancellation.statusChanges).toEqual([
      {
        applicationTermId: "at-1",
        fromStatus: "CONFIRMED",
        toStatus: "CANCELLED",
        changedById: "organizer",
      },
      {
        applicationTermId: "at-2",
        fromStatus: "WAITLISTED",
        toStatus: "CANCELLED",
        changedById: "organizer",
      },
      {
        applicationTermId: "at-3",
        fromStatus: "TO_EVALUATE",
        toStatus: "CANCELLED",
        changedById: "organizer",
      },
    ])
    expect(cancellation.emails.map((job) => job.applicationId)).toEqual(["a-1", "a-2", "a-3"])
  })

  it("cancels a term with nobody in it, without a reason", () => {
    const cancellation = cancellationOf(
      decideTermCancellation(state([]), { ...input, reason: null }),
    )

    expect(cancellation).toEqual({
      termId: "term",
      cancelledAt: now,
      reason: null,
      statusChanges: [],
      notifications: [],
      emails: [],
    })
  })

  it("rings the bell only of an applicant with an account", () => {
    const cancellation = cancellationOf(
      decideTermCancellation(
        state([application(1, "CONFIRMED", { userId: "user-1" }), application(2, "WAITLISTED")]),
        input,
      ),
    )

    expect(cancellation.notifications).toEqual([
      {
        userId: "user-1",
        type: "STATUS_CHANGED",
        kind: "TERM_CANCELLED",
        applicationId: "a-1",
        params: {
          eventName: "Letní kemp",
          participantName: "Adam Zrušený1",
          termStartsOn: "2027-07-12",
          termEndsOn: "2027-07-19",
          fromStatus: "CONFIRMED",
          toStatus: "CANCELLED",
        },
      },
    ])
  })

  it("queues e-mail no. 15 once per term and application", () => {
    const [email] = cancellationOf(
      decideTermCancellation(state([application(1, "CONFIRMED")], { name: "První týden" }), input),
    ).emails

    expect(email).toEqual({
      organizationId: "org",
      eventId: "event",
      applicationId: "a-1",
      dedupeKey: "term-cancelled:term:a-1",
      template: "TERM_CANCELLED",
      recipient: "a1@example.com",
      locale: "cs",
      data: {
        data: {
          email: "a1@example.com",
          locale: "cs",
          eventName: "Letní kemp",
          organizationName: "Letní kemp z. s.",
          termName: "První týden",
          gender: "MALE",
          firstName: "Adam",
          lastName: "Zrušený1",
          accessToken: "token-1",
        },
      },
    })
  })

  it("writes the e-mail in the account's language, else in its first application's (D-078)", () => {
    const { emails } = cancellationOf(
      decideTermCancellation(
        state([
          application(1, "CONFIRMED", {
            userId: "u1",
            userLocale: "en",
            firstApplicationLocale: "cs",
          }),
          application(2, "CONFIRMED", {
            userId: "u2",
            userLocale: null,
            firstApplicationLocale: "en",
          }),
          application(3, "CONFIRMED", { locale: "en" }),
        ]),
        input,
      ),
    )

    expect(emails.map((job) => job.locale)).toEqual(["en", "en", "en"])
  })
})
