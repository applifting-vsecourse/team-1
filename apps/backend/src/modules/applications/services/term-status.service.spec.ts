import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { TermCancellationState } from "@/modules/applications/domain/term-cancellation"
import { StatusChangeResult } from "@/modules/applications/domain/term-status"
import {
  SubstituteApplication,
  SubstitutesRepository,
  SubstituteTermState,
} from "@/modules/applications/repositories/substitutes.repository"
import {
  FreedBedsTransaction,
  TermStatusRepository,
} from "@/modules/applications/repositories/term-status.repository"
import { EventSetupService } from "@/modules/applications/services/event-setup.service"
import { TermStatusService } from "@/modules/applications/services/term-status.service"
import { CancellationFeeService } from "@/modules/economics/services/cancellation-fee.service"
import { ApplicationConfirmationMailer } from "@/modules/participants/services/application-confirmation-mailer.service"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { ForbiddenException, HttpStatus, Logger } from "@nestjs/common"

const result = (
  to: StatusChangeResult["to"],
  from: StatusChangeResult["from"] = "WAITLISTED",
): StatusChangeResult => ({
  from,
  to,
  email: "petra@example.com",
  locale: "cs",
  eventName: "Kemp",
  organizationName: "Alpine Collective",
  bankAccount: "2900123456/2010",
  termName: "T1",
  gender: "FEMALE",
  application: {
    number: 1,
    firstName: "Jana",
    lastName: "Nováková",
    accessToken: "token",
    terms: [{ name: "T1", termNumber: 1, status: to, priceCzk: 1000 }],
  },
})

describe("TermStatusService", () => {
  const user = { id: "u1", accountType: "ORGANIZER" } as Identity
  let repository: { changeStatus: jest.Mock }
  let substitutes: { findTermStateById: jest.Mock }
  let access: { assertCanAccessApplication: jest.Mock }
  let mailer: { sendApplicationChange: jest.Mock }
  let emailQueue: { kick: jest.Mock }
  let service: TermStatusService

  beforeEach(() => {
    emailQueue = { kick: jest.fn() }
    repository = { changeStatus: jest.fn() }
    substitutes = { findTermStateById: jest.fn().mockResolvedValue(null) }
    access = { assertCanAccessApplication: jest.fn().mockResolvedValue({ organizationId: "org" }) }
    mailer = { sendApplicationChange: jest.fn().mockResolvedValue(undefined) }
    service = new TermStatusService(
      repository as unknown as TermStatusRepository,
      substitutes as unknown as SubstitutesRepository,
      access as unknown as OrganizationAccessService,
      mailer as unknown as ApplicationConfirmationMailer,
      emailQueue as unknown as QueuedEmailDispatcher,
      {} as UnitOfWork,
      {} as EventSetupService,
      {} as CancellationFeeService,
    )
  })

  it("takes the acting user from the session and the organization from the application", async () => {
    repository.changeStatus.mockResolvedValue(result("CONFIRMED"))

    await service.changeByOrganizer(user, "a1", "t1", "CONFIRMED", true)

    expect(repository.changeStatus).toHaveBeenCalledWith(
      {
        organizationId: "org",
        applicationId: "a1",
        termId: "t1",
        to: "CONFIRMED",
        actorId: "u1",
        isOverCapacityConfirmed: true,
      },
      expect.any(Function),
      { fillFreedBeds: expect.any(Function) },
    )
  })

  it("leaves the e-mail of a bulk action to the queue and does not send it itself (#737)", async () => {
    repository.changeStatus.mockResolvedValue(result("CONFIRMED"))

    await service.applyChange({
      organizationId: "org",
      applicationId: "a1",
      termId: "t1",
      to: "CONFIRMED",
      actorId: "u1",
      isOverCapacityConfirmed: false,
      isEmailQueued: true,
    })

    expect(emailQueue.kick).toHaveBeenCalledTimes(1)
    expect(mailer.sendApplicationChange).not.toHaveBeenCalled()
  })

  it("e-mails the applicant with payment details after a confirmation", async () => {
    repository.changeStatus.mockResolvedValue(result("CONFIRMED"))

    await service.changeByOrganizer(user, "a1", "t1", "CONFIRMED", false)

    expect(mailer.sendApplicationChange).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "CONFIRMED_FROM_WAITLIST",
        isAmountChanged: true,
        email: "petra@example.com",
      }),
    )
  })

  it.each([
    ["no. 2", "TO_EVALUATE", "CONFIRMED", "CONFIRMED", true],
    ["no. 3", "TO_EVALUATE", "WAITLISTED", "WAITLISTED", false],
    ["no. 4", "TO_EVALUATE", "CANCELLED", "REJECTED", false],
    ["no. 5", "WAITLISTED", "CONFIRMED", "CONFIRMED_FROM_WAITLIST", true],
    ["no. 10", "CONFIRMED", "CANCELLED", "REJECTED", false],
    ["no. 13", "CONFIRMED", "WAITLISTED", "WAITLISTED_AFTER_CONFIRMED", false],
    ["no. 14", "WAITLISTED", "CANCELLED", "CANCELLED_BY_ORGANIZER", false],
  ] as const)(
    "EMAILY.md %s: an organizer's change %s → %s e-mails kind %s",
    async (_row, from, to, kind, isAmountChanged) => {
      repository.changeStatus.mockResolvedValue(result(to, from))

      await service.changeByOrganizer(user, "a1", "t1", to, false)

      expect(mailer.sendApplicationChange).toHaveBeenCalledTimes(1)
      expect(mailer.sendApplicationChange).toHaveBeenCalledWith(
        expect.objectContaining({
          kind,
          isAmountChanged,
          organizationName: "Alpine Collective",
          termName: "T1",
          gender: "FEMALE",
        }),
      )
    },
  )

  it("sends no e-mail and changes nothing for a foreign application", async () => {
    access.assertCanAccessApplication.mockRejectedValue(new ForbiddenException())

    await expect(service.changeByOrganizer(user, "a1", "t1", "CONFIRMED", false)).rejects.toThrow(
      ForbiddenException,
    )
    expect(repository.changeStatus).not.toHaveBeenCalled()
    expect(mailer.sendApplicationChange).not.toHaveBeenCalled()
  })

  it("rejects with a 409 code the domain decides, and sends no e-mail", async () => {
    repository.changeStatus.mockImplementation(
      (_command: unknown, decide: (snapshot: unknown) => void) => {
        decide({ status: "CANCELLED", gender: "FEMALE", rooms: [], confirmedGenders: [] })
        return Promise.resolve(result("WAITLISTED"))
      },
    )

    await expect(
      service.changeByOrganizer(user, "a1", "t1", "WAITLISTED", false),
    ).rejects.toMatchObject({
      status: 409,
      code: "INVALID_STATUS_TRANSITION",
    })
    expect(mailer.sendApplicationChange).not.toHaveBeenCalled()
  })

  it("answers 404 when the term of the application is not found", async () => {
    repository.changeStatus.mockResolvedValue(null)

    await expect(
      service.changeByOrganizer(user, "a1", "t1", "CANCELLED", false),
    ).rejects.toMatchObject({
      status: 404,
    })
  })

  it("lets the system change a status with no actor", async () => {
    repository.changeStatus.mockResolvedValue(result("CANCELLED"))

    await service.applyChange({
      organizationId: "org",
      applicationId: "a1",
      termId: "t1",
      to: "CANCELLED",
      actorId: null,
      isOverCapacityConfirmed: false,
    })

    expect(repository.changeStatus).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: null }),
      expect.any(Function),
      expect.anything(),
    )
  })

  it("refuses a change whose expected current status is no longer the status, so a decision made meanwhile stays", async () => {
    repository.changeStatus.mockImplementation(
      async (_command: unknown, decide: (snapshot: unknown) => void) => {
        decide({ status: "CONFIRMED", gender: "MALE", rooms: [], confirmedGenders: [] })
        return result("WAITLISTED")
      },
    )

    await expect(
      service.applyChange({
        organizationId: "org",
        applicationId: "a1",
        termId: "t1",
        to: "WAITLISTED",
        actorId: "u1",
        isOverCapacityConfirmed: false,
        expectedFrom: "TO_EVALUATE",
      }),
    ).rejects.toMatchObject({ status: 409, code: "INVALID_STATUS_TRANSITION" })
    expect(mailer.sendApplicationChange).not.toHaveBeenCalled()
  })

  it("sends e-mail no. 6 without payment details when the system cancels a waitlisted application", async () => {
    repository.changeStatus.mockResolvedValue(result("CANCELLED"))
    const command = {
      organizationId: "org",
      applicationId: "a1",
      termId: "t1",
      to: "CANCELLED" as const,
      isOverCapacityConfirmed: false,
    }

    await service.applyChange({ ...command, actorId: null })
    await service.applyChange({ ...command, actorId: "u1" })

    expect(mailer.sendApplicationChange).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ kind: "NO_BED_FREED", isAmountChanged: false, locale: "cs" }),
    )
    expect(mailer.sendApplicationChange).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ kind: "CANCELLED_BY_ORGANIZER" }),
    )
  })
})

describe("TermStatusService.fillFreedBeds (US-31)", () => {
  const waiting = (id: string, gender: "FEMALE" | "MALE", minute: number): SubstituteApplication =>
    ({
      applicationId: id,
      termId: "t1",
      roomMode: "GENDERED",
      gender,
      status: "WAITLISTED",
      submittedAt: new Date(Date.UTC(2027, 2, 10, 9, minute)),
      number: minute + 1,
    }) as SubstituteApplication
  const state = (overrides: Partial<SubstituteTermState> = {}): SubstituteTermState => ({
    termId: "t1",
    name: null,
    organizationId: "org",
    eventId: "e1",
    isCancelled: false,
    startsOn: new Date("2099-07-01"),
    endsOn: new Date("2099-07-08"),
    evaluationMode: "AUTOMATIC",
    roomMode: "GENDERED",
    rooms: [{ capacity: 2, extraBeds: 0, gender: "MALE" }],
    confirmedGenders: ["MALE"],
    waitlisted: [waiting("petr", "MALE", 1), waiting("adam", "MALE", 0)],
    ...overrides,
  })
  /** The transaction that freed the bed. */
  let within: { findTermState: jest.Mock; changeStatus: jest.Mock }
  let mailer: { sendApplicationChange: jest.Mock }
  let emailQueue: { kick: jest.Mock }
  let service: TermStatusService

  beforeEach(() => {
    within = {
      findTermState: jest.fn(),
      changeStatus: jest.fn().mockResolvedValue(result("CONFIRMED")),
    }
    mailer = { sendApplicationChange: jest.fn().mockResolvedValue(undefined) }
    emailQueue = { kick: jest.fn() }
    service = new TermStatusService(
      {} as unknown as TermStatusRepository,
      {} as unknown as SubstitutesRepository,
      {} as unknown as OrganizationAccessService,
      mailer as unknown as ApplicationConfirmationMailer,
      emailQueue as unknown as QueuedEmailDispatcher,
      {} as UnitOfWork,
      {} as EventSetupService,
      {} as CancellationFeeService,
    )
  })

  const male = { termId: "t1", gender: "MALE" } as const
  const female = { termId: "t1", gender: "FEMALE" } as const
  const confirmedIds = (): string[] =>
    within.changeStatus.mock.calls.map(([command]) => command.applicationId)

  it("confirms the first substitute in order of receipt as the system, queueing the e-mail in the same transaction", async () => {
    within.findTermState.mockResolvedValueOnce(state())

    await service.fillFreedBeds([male], within)

    expect(within.changeStatus).toHaveBeenCalledTimes(1)
    expect(within.changeStatus).toHaveBeenCalledWith(
      {
        organizationId: "org",
        applicationId: "adam",
        termId: "t1",
        to: "CONFIRMED",
        actorId: null,
        isOverCapacityConfirmed: false,
        isEmailQueued: true,
      },
      expect.any(Function),
    )
    // Sent by the queue after the commit, never from inside the transaction.
    expect(mailer.sendApplicationChange).not.toHaveBeenCalled()
    expect(emailQueue.kick).not.toHaveBeenCalled()
    service.sendFilledBedEmails([male])
    expect(emailQueue.kick).toHaveBeenCalledTimes(1)
  })

  it("confirms one substitute per freed bed, however many beds are free", async () => {
    // Two beds are free in the term, but the action freed one: the other was free before.
    within.findTermState.mockResolvedValue(state({ confirmedGenders: [] }))

    await service.fillFreedBeds([male], within)

    expect(confirmedIds()).toEqual(["adam"])
  })

  it("confirms two substitutes for two freed beds, one round each", async () => {
    within.findTermState
      .mockResolvedValueOnce(state({ confirmedGenders: [] }))
      .mockResolvedValueOnce(
        state({ confirmedGenders: ["MALE"], waitlisted: [waiting("petr", "MALE", 1)] }),
      )

    await service.fillFreedBeds([male, male], within)

    expect(confirmedIds()).toEqual(["adam", "petr"])
  })

  it("fills a freed bed only from its own bed group", async () => {
    // A free women's bed that was added earlier is not taken when a man leaves.
    within.findTermState.mockResolvedValue(
      state({
        rooms: [
          { capacity: 1, extraBeds: 0, gender: "MALE" },
          { capacity: 1, extraBeds: 0, gender: "FEMALE" },
        ],
        confirmedGenders: [],
        waitlisted: [waiting("jana", "FEMALE", 0), waiting("adam", "MALE", 1)],
      }),
    )

    await service.fillFreedBeds([male], within)
    expect(confirmedIds()).toEqual(["adam"])

    within.changeStatus.mockClear()
    await service.fillFreedBeds([female], within)
    expect(confirmedIds()).toEqual(["jana"])
  })

  it("does not give the bed back to the one that has just been moved to the waitlist", async () => {
    within.findTermState.mockResolvedValueOnce(state({ confirmedGenders: [] }))

    await service.fillFreedBeds([male], within, { except: "adam" })

    expect(confirmedIds()).toEqual(["petr"])
  })

  it("leaves the proposal to the organizer in the manual mode", async () => {
    within.findTermState.mockResolvedValue(state({ evaluationMode: "MANUAL" }))

    await service.fillFreedBeds([male], within)

    expect(within.changeStatus).not.toHaveBeenCalled()
  })

  it("confirms nobody once the term has started, the waitlist is cancelled then (D-064)", async () => {
    within.findTermState.mockResolvedValue(state({ startsOn: new Date("2020-07-01") }))

    await service.fillFreedBeds([male], within)

    expect(within.changeStatus).not.toHaveBeenCalled()
  })

  it("confirms nobody into a cancelled term or when the bed is gone", async () => {
    within.findTermState.mockResolvedValueOnce(state({ isCancelled: true }))
    await service.fillFreedBeds([male], within)
    within.findTermState.mockResolvedValueOnce(state({ confirmedGenders: ["MALE", "MALE"] }))
    await service.fillFreedBeds([male], within)

    expect(within.changeStatus).not.toHaveBeenCalled()
  })

  it("leaves the bed free when the decision refuses the confirmation, and keeps the change", async () => {
    within.findTermState.mockResolvedValue(state())
    within.changeStatus.mockRejectedValueOnce(
      new AppException(HttpStatus.CONFLICT, "CAPACITY_EXCEEDED"),
    )
    const warned = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined)

    await expect(service.fillFreedBeds([male], within)).resolves.toBeUndefined()

    expect(within.changeStatus).toHaveBeenCalledTimes(1)
    expect(warned).toHaveBeenCalledTimes(1)
    warned.mockRestore()
  })

  it("fails the change that freed the bed on an unexpected failure, so both roll back together", async () => {
    within.findTermState.mockRejectedValue(new Error("db down"))

    await expect(service.fillFreedBeds([male], within)).rejects.toThrow("db down")
  })
})

describe("TermStatusService: a freed bed is filled in the transaction that freed it (D-108)", () => {
  let repository: { changeStatus: jest.Mock }
  let emailQueue: { kick: jest.Mock }
  let service: TermStatusService

  beforeEach(() => {
    repository = { changeStatus: jest.fn() }
    emailQueue = { kick: jest.fn() }
    service = new TermStatusService(
      repository as unknown as TermStatusRepository,
      {} as unknown as SubstitutesRepository,
      {} as unknown as OrganizationAccessService,
      { sendApplicationChange: jest.fn() } as unknown as ApplicationConfirmationMailer,
      emailQueue as unknown as QueuedEmailDispatcher,
      {} as UnitOfWork,
      {} as EventSetupService,
      {} as CancellationFeeService,
    )
  })

  it("hands the filling to the repository and sends its e-mails after the commit", async () => {
    const fill = jest.spyOn(service, "fillFreedBeds").mockResolvedValue(undefined)
    const within = {} as FreedBedsTransaction
    repository.changeStatus.mockImplementation(
      async (
        _command: unknown,
        _decide: unknown,
        options: { fillFreedBeds: (beds: unknown[], within: unknown) => Promise<void> },
      ) => {
        await options.fillFreedBeds([{ termId: "t1", gender: "FEMALE" }], within)
        expect(emailQueue.kick).not.toHaveBeenCalled()
        return result("CANCELLED", "CONFIRMED")
      },
    )

    await service.applyChange({
      organizationId: "org",
      applicationId: "a1",
      termId: "t1",
      to: "CANCELLED",
      actorId: "u1",
      isOverCapacityConfirmed: false,
    })

    expect(fill).toHaveBeenCalledWith([{ termId: "t1", gender: "FEMALE" }], within, {
      except: "a1",
    })
    expect(emailQueue.kick).toHaveBeenCalledTimes(1)
  })
})

describe("TermStatusService.cancelTerm (US-131)", () => {
  const user = { id: "u1", accountType: "ORGANIZER" } as Identity
  const tx = {} as Transaction
  const state: TermCancellationState = {
    organizationId: "org",
    eventId: "e1",
    eventName: "Kemp",
    organizationName: "Alpine Collective",
    term: {
      id: "t1",
      name: "T1",
      startsOn: new Date("2027-07-12"),
      endsOn: new Date("2027-07-19"),
      cancelledAt: null,
    },
    applications: [],
  }
  const eventSetup = {
    preserveCompletedSetup: jest.fn().mockResolvedValue(undefined),
    launchDueRegistration: jest.fn().mockResolvedValue(undefined),
  }
  let repository: { findTermCancellationState: jest.Mock; saveTermCancellation: jest.Mock }
  let emailQueue: { kick: jest.Mock }
  let service: TermStatusService

  beforeEach(() => {
    repository = {
      findTermCancellationState: jest.fn().mockResolvedValue(state),
      saveTermCancellation: jest.fn().mockResolvedValue(undefined),
    }
    emailQueue = { kick: jest.fn() }
    const unitOfWork = {
      forEvent: jest.fn((_eventId: string, work: (tx: Transaction) => Promise<unknown>) =>
        work(tx),
      ),
    }
    service = new TermStatusService(
      repository as unknown as TermStatusRepository,
      {} as SubstitutesRepository,
      {
        assertCanAccessEvent: jest.fn().mockResolvedValue({ organizationId: "org" }),
      } as unknown as OrganizationAccessService,
      {} as ApplicationConfirmationMailer,
      emailQueue as unknown as QueuedEmailDispatcher,
      unitOfWork as unknown as UnitOfWork,
      eventSetup as unknown as EventSetupService,
      {} as CancellationFeeService,
    )
  })

  it("loads, decides and saves in one unit of work, then wakes the e-mail queue", async () => {
    await expect(service.cancelTerm(user, "e1", "t1", "Areál nedostupný")).resolves.toBe(0)

    expect(repository.findTermCancellationState).toHaveBeenCalledWith(tx, {
      organizationId: "org",
      eventId: "e1",
      termId: "t1",
    })
    expect(eventSetup.preserveCompletedSetup).toHaveBeenCalledWith(tx, "e1", "org")
    expect(eventSetup.launchDueRegistration).toHaveBeenCalledWith(tx, "e1")
    expect(repository.saveTermCancellation).toHaveBeenCalledWith(
      tx,
      "org",
      expect.objectContaining({ termId: "t1", reason: "Areál nedostupný" }),
    )
    expect(emailQueue.kick).toHaveBeenCalled()
  })

  it("refuses a term cancelled before and saves nothing", async () => {
    repository.findTermCancellationState.mockResolvedValue({
      ...state,
      term: { ...state.term, cancelledAt: new Date() },
    })

    await expect(service.cancelTerm(user, "e1", "t1", null)).rejects.toMatchObject({
      code: "TERM_CANCELLED",
    })
    expect(repository.saveTermCancellation).not.toHaveBeenCalled()
    expect(emailQueue.kick).not.toHaveBeenCalled()
  })

  it("answers 403 for a term outside the event", async () => {
    repository.findTermCancellationState.mockResolvedValue(null)

    await expect(service.cancelTerm(user, "e1", "t1", null)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
    expect(repository.saveTermCancellation).not.toHaveBeenCalled()
  })
})
