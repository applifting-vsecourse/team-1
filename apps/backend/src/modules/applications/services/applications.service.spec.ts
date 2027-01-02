import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  SavedApplication,
  SubmissionEvent,
} from "@/modules/applications/domain/application-submission"
import { ApplicationsRepository } from "@/modules/applications/repositories/applications.repository"
import { RegistrationLaunchService } from "@/modules/applications/services/registration-launch.service"
import { QueuedEmail } from "@/modules/participants/domain/queued-email"
import { SubmissionConfirmation } from "@/modules/participants/domain/submission-confirmation"
import { ParticipantAccountsService } from "@/modules/participants/services/participant-accounts.service"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus } from "@nestjs/common"
import { mock, MockProxy } from "jest-mock-extended"
import { ApplicationsService } from "./applications.service"

const event: SubmissionEvent = {
  registrationPaused: false,
  id: "e1",
  organizationId: "o1",
  organizationName: "Alpine Collective",
  name: "Letní kemp",
  bankAccount: "2900123456/2010",
  evaluationMode: "AUTOMATIC",
  termsWithoutRooms: 0,
  evaluationModePending: false,
  paymentPeriod: { days: 14, changes: [] },
  terms: [
    {
      id: "t1",
      name: "1. týden",
      startsOn: "2027-07-04",
      endsOn: "2027-07-10",
      number: 1,
      priceCzk: 4500,
      fixedPaymentDate: { paymentDueOn: null, paymentDateChanges: [] },
    },
  ],
}
const participant = {
  firstName: "Eva",
  lastName: "Nováková",
  birthDate: "2014-05-18",
  gender: "FEMALE" as const,
  termIds: ["t1"],
}
const savedApplication = {
  id: "a1",
  number: 7,
  accessToken: "tok",
  firstName: "Eva",
  terms: [{ termId: "t1", status: "CONFIRMED" as const, priceCzk: 4500 }],
  submittedAt: new Date("2026-11-29T12:00:00Z"),
}

describe("ApplicationsService", () => {
  let repository: MockProxy<ApplicationsRepository>
  let accounts: MockProxy<ParticipantAccountsService>
  let emailQueue: MockProxy<QueuedEmailDispatcher>
  let queued: QueuedEmail[]
  let access: MockProxy<OrganizationAccessService>
  const transaction = {} as Transaction
  let unitOfWork: MockProxy<UnitOfWork>
  let service: ApplicationsService
  let savedResult: SavedApplication[]
  // What the repository reads under the event lock; unset: the event as loaded before it.
  let lockedPaymentPeriod: SubmissionEvent["paymentPeriod"] | undefined
  const confirmation = (index = 0): SubmissionConfirmation => {
    const job = queued[index]
    if (job?.template !== "SUBMISSION_CONFIRMATION") throw new Error("No confirmation queued")
    return job.data
  }

  beforeEach(() => {
    lockedPaymentPeriod = undefined
    jest.useFakeTimers({ now: new Date("2026-11-29T12:00:00Z") })
    savedResult = [savedApplication]
    repository = mock<ApplicationsRepository>()
    accounts = mock<ParticipantAccountsService>()
    emailQueue = mock<QueuedEmailDispatcher>()
    queued = []
    access = mock<OrganizationAccessService>()
    unitOfWork = mock<UnitOfWork>()
    unitOfWork.forEvent.mockImplementation((_eventId, work) => work(transaction))
    service = new ApplicationsService(
      repository,
      accounts,
      emailQueue,
      access,
      mock<RegistrationLaunchService>(),
      unitOfWork,
    )
    repository.findEventForSubmission.mockResolvedValue(event)
    repository.findSubmissionUnderLock.mockResolvedValue(event)
    accounts.ensureAccount.mockResolvedValue({ userId: "u1", isNew: true, mustSetPassword: true })
    // What the transaction does: the account is created inside it, then the e-mail is made.
    repository.saveEvaluated.mockImplementation(async (_event, applications, _evaluate, make) => {
      const userId = applications[0].userId
      if (typeof userId === "function") await userId()
      const saved = savedResult
      queued.push(
        make(saved, event.bankAccount, {
          paymentPeriod: lockedPaymentPeriod ?? event.paymentPeriod,
          fixedPaymentDates: new Map(),
        }),
      )
      return saved
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it("dates the e-mail by the payment period read under the event lock, not the one loaded before it", async () => {
    // The period was lengthened from 14 to 20 days while the submission waited for the lock.
    lockedPaymentPeriod = { days: 20, changes: [] }
    const publicEvent = { ...event, paymentPeriod: { days: 14, changes: [] } }
    repository.findEventForSubmission.mockResolvedValue(publicEvent)
    repository.findSubmissionUnderLock.mockResolvedValue(publicEvent)

    await service.submit("link", { email: "a@example.com", participants: [participant] }, "cs")

    expect(confirmation().applications[0].terms).toEqual([
      expect.objectContaining({ paymentDeadline: "2026-12-19T12:00:00.000Z" }),
    ])
  })

  it("sends the ordinary confirmation and access e-mail after an organizer adds an application", async () => {
    const organizer = new Identity(
      "organizer",
      "organizer@example.com",
      "Organizer",
      "ORGANIZER",
      false,
    )
    access.assertCanAccessEvent.mockResolvedValue({ organizationId: "o1" })
    repository.findEventForOrganizer.mockResolvedValue(event)

    await service.submitByOrganizer(
      organizer,
      "e1",
      {
        firstName: "Eva",
        lastName: "Nováková",
        birthDate: "2014-05-18",
        gender: "FEMALE",
        email: "A@Example.com",
        phone: "+420 777 123 456",
        consent: true,
        terms: [{ termId: "t1", status: "CONFIRMED" }],
      },
      "cs",
    )

    expect(repository.saveEvaluated).toHaveBeenCalledWith(
      event,
      [expect.objectContaining({ phone: "+420777123456", consentAt: expect.any(Date) })],
      expect.any(Function),
      expect.any(Function),
      { organizerId: "organizer" },
    )
    expect(confirmation()).toEqual(
      expect.objectContaining({
        email: "a@example.com",
        mustSetPassword: true,
        applications: [expect.objectContaining({ number: 7, firstName: "Eva" })],
      }),
    )
    // Same due date as for a public application (D-404).
    expect(confirmation().applications[0].terms).toEqual([
      expect.objectContaining({ paymentDeadline: "2026-12-13T12:00:00.000Z" }),
    ])
    expect(emailQueue.kick).toHaveBeenCalledTimes(1)
  })

  describe("phone of a manually added application", () => {
    const organizer = new Identity(
      "organizer",
      "organizer@example.com",
      "Organizer",
      "ORGANIZER",
      false,
    )
    const manualInput = {
      firstName: "Eva",
      lastName: "Nováková",
      birthDate: "2014-05-18",
      gender: "FEMALE" as const,
      email: "eva@example.com",
      consent: true as const,
      terms: [{ termId: "t1", status: "CONFIRMED" as const }],
    }

    beforeEach(() => {
      access.assertCanAccessEvent.mockResolvedValue({ organizationId: "o1" })
      repository.findEventForOrganizer.mockResolvedValue(event)
    })

    it.each([undefined, null, "", "   "])("stores no phone for %j", async (phone) => {
      await service.submitByOrganizer(organizer, "e1", { ...manualInput, phone }, "cs")

      expect(repository.saveEvaluated).toHaveBeenCalledWith(
        event,
        [expect.not.objectContaining({ phone: expect.anything() })],
        expect.any(Function),
        expect.any(Function),
        { organizerId: "organizer" },
      )
    })

    it.each(["abc", "123456x", "123454623123121221212121212112"])(
      "rejects the phone %j before anything is stored or sent",
      async (phone) => {
        await expect(
          service.submitByOrganizer(organizer, "e1", { ...manualInput, phone }, "cs"),
        ).rejects.toMatchObject(new AppException(HttpStatus.BAD_REQUEST, "INVALID_PHONE"))
        expect(repository.saveEvaluated).not.toHaveBeenCalled()
        expect(emailQueue.kick).not.toHaveBeenCalled()
      },
    )
  })

  it("stores one summary e-mail with the application and starts the queue", async () => {
    await service.submit("link", { email: "A@Example.com", participants: [participant] }, "cs")

    expect(accounts.ensureAccount).toHaveBeenCalledWith(
      expect.objectContaining({ email: "A@Example.com" }),
    )
    expect(repository.saveEvaluated).toHaveBeenCalledWith(
      event,
      [expect.objectContaining({ userId: "u1" })],
      expect.any(Function),
      expect.any(Function),
      { transaction },
    )
    expect(queued).toHaveLength(1)
    expect(emailQueue.kick).toHaveBeenCalledTimes(1)
    expect(confirmation()).toEqual(
      expect.objectContaining({
        email: "a@example.com",
        locale: "cs",
        eventName: "Letní kemp",
        organizationName: "Alpine Collective",
        bankAccount: "2900123456/2010",
        mustSetPassword: true,
        applications: [
          expect.objectContaining({
            number: 7,
            firstName: "Eva",
            terms: [
              {
                name: "1. týden",
                dates: "4.–10. 7. 2027",
                termNumber: 1,
                status: "CONFIRMED",
                priceCzk: 4500,
                paymentDeadline: "2026-12-13T12:00:00.000Z",
              },
            ],
          }),
        ],
      }),
    )
  })

  it("names a term without a name by its dates in the e-mail", async () => {
    repository.findEventForSubmission.mockResolvedValue({
      ...event,
      terms: [{ ...event.terms[0], name: null }],
    })

    await service.submit("link", { email: "a@example.com", participants: [participant] }, "cs")

    expect(confirmation().applications[0].terms).toEqual([
      {
        name: "4.–10. 7. 2027",
        dates: "4.–10. 7. 2027",
        termNumber: 1,
        status: "CONFIRMED",
        priceCzk: 4500,
        paymentDeadline: "2026-12-13T12:00:00.000Z",
      },
    ])
  })

  it("queues still one e-mail when the submission holds two participants", async () => {
    savedResult = [
      {
        id: "a1",
        number: 7,
        accessToken: "tok-1",
        firstName: "Eva",
        terms: [{ termId: "t1", status: "CONFIRMED", priceCzk: 4500 }],
        submittedAt: new Date("2026-11-29T12:00:00Z"),
      },
      {
        id: "a2",
        number: 8,
        accessToken: "tok-2",
        firstName: "Adam",
        terms: [{ termId: "t1", status: "WAITLISTED", priceCzk: 4500 }],
        submittedAt: new Date("2026-11-29T12:00:00Z"),
      },
    ]

    await service.submit(
      "link",
      {
        email: "a@example.com",
        participants: [participant, { ...participant, firstName: "Adam" }],
      },
      "en",
    )

    expect(queued).toHaveLength(1)
    expect(confirmation().applications.map((a) => a.number)).toEqual([7, 8])
  })

  it("rejects a term that is not in the event before touching accounts", async () => {
    await expect(
      service.submit(
        "link",
        { email: "a@example.com", participants: [{ ...participant, termIds: ["other"] }] },
        "en",
      ),
    ).rejects.toMatchObject({ status: 400 })
    expect(accounts.ensureAccount).not.toHaveBeenCalled()
  })

  it("rejects a shared submission with a started term before touching accounts", async () => {
    repository.findEventForSubmission.mockResolvedValue({
      ...event,
      terms: [
        event.terms[0],
        { ...event.terms[0], id: "started", startsOn: "2026-11-29", endsOn: "2026-11-30" },
      ],
    })

    await expect(
      service.submit(
        "link",
        {
          email: "new@example.com",
          participants: [participant, { ...participant, firstName: "Adam", termIds: ["started"] }],
        },
        "en",
      ),
    ).rejects.toMatchObject(new AppException(HttpStatus.CONFLICT, "TERM_STARTED"))

    expect(accounts.ensureAccount).not.toHaveBeenCalled()
    expect(repository.saveEvaluated).not.toHaveBeenCalled()
  })

  it("creates no account and saves nothing for a duplicate participant", async () => {
    repository.assertNoDuplicate.mockRejectedValue(
      new AppException(HttpStatus.CONFLICT, "APPLICATION_DUPLICATE"),
    )
    await expect(
      service.submit("link", { email: "new@example.com", participants: [participant] }, "en"),
    ).rejects.toMatchObject({ status: 409 })
    expect(accounts.ensureAccount).not.toHaveBeenCalled()
    expect(repository.saveEvaluated).not.toHaveBeenCalled()
  })

  it("rejects a link that lost readiness before the event lock without saving or sending", async () => {
    repository.findSubmissionUnderLock.mockResolvedValue({ ...event, termsWithoutRooms: 1 })

    await expect(
      service.submit("link", { email: "a@example.com", participants: [participant] }, "en"),
    ).rejects.toMatchObject({ status: 404 })

    expect(unitOfWork.forEvent).toHaveBeenCalledWith(event.id, expect.any(Function))
    expect(repository.findSubmissionUnderLock).toHaveBeenCalledWith(transaction, event.id, "link")
    expect(repository.saveEvaluated).not.toHaveBeenCalled()
    expect(emailQueue.kick).not.toHaveBeenCalled()
  })

  it("answers an unknown or not yet open link with 404", async () => {
    repository.findEventForSubmission.mockResolvedValue({ ...event, termsWithoutRooms: 1 })
    await expect(
      service.submit("link", { email: "a@example.com", participants: [participant] }, "en"),
    ).rejects.toMatchObject({ status: 404 })
  })
})
