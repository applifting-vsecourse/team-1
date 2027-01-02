import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { evaluateManualSubmission } from "@/modules/applications/domain/manual-submission"
import { QueuedEmail } from "@/modules/participants/domain/queued-email"
import { SubmissionConfirmation } from "@/modules/participants/domain/submission-confirmation"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus } from "@nestjs/common"
import { ApplicationsRepository, ApplicationToSave } from "./applications.repository"

const confirmation = (): QueuedEmail => ({
  template: "SUBMISSION_CONFIRMATION",
  data: {} as SubmissionConfirmation,
})

describe("ApplicationsRepository deferred account creation", () => {
  const setup = () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ evaluationMode: "AUTOMATIC" }])
        .mockResolvedValueOnce([
          { id: "t1", startsOn: new Date("2099-01-01"), endsOn: new Date("2099-01-02") },
        ]),
      applicationTerm: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ termId: "t1", application: { gender: "FEMALE" } }]),
      },
      room: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ termId: "t1", capacity: 1, extraBeds: 0, gender: "FEMALE" }]),
      },
      application: { create: jest.fn().mockResolvedValue({ id: "a1", number: 1 }) },
      event: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          paymentsEnabled: true,
          organization: { bankAccount: null },
          paymentPeriodDays: 14,
          paymentPeriodChanges: [],
          terms: [],
        }),
      },
    }
    const prisma = { $transaction: (fn: (t: typeof tx) => unknown): unknown => fn(tx) }
    const resolveUserId = jest.fn().mockResolvedValue("u1")
    const application: ApplicationToSave = {
      firstName: "Eva",
      lastName: "Novak",
      birthDate: "2000-05-15",
      gender: "FEMALE",
      email: "eva@example.com",
      phone: "+420777123456",
      locale: "en",
      consentAt: new Date(),
      accessToken: "token",
      termIds: ["t1"],
      userId: resolveUserId,
    }
    const emailJobs = { enqueue: jest.fn().mockResolvedValue(undefined) }
    return {
      repository: new ApplicationsRepository(
        prisma as unknown as PrismaService,
        emailJobs as unknown as PrismaEmailJobRepository,
      ),
      emailJobs,
      tx,
      application,
      resolveUserId,
    }
  }

  it("rejects current occupancy under the database lock before creating an account", async () => {
    const { repository, tx, application, resolveUserId } = setup()
    await expect(
      repository.saveEvaluated(
        { id: "e1", organizationId: "o1" },
        [application],
        (snapshot) => {
          expect(tx.$queryRaw).toHaveBeenCalledTimes(2)
          const result = evaluateManualSubmission(
            [{ termId: "t1", status: "CONFIRMED", priceCzk: 1000 }],
            "FEMALE",
            snapshot,
          )
          if (result.overCapacity.length) {
            throw new AppException(HttpStatus.CONFLICT, "CAPACITY_EXCEEDED")
          }
          return [result.terms]
        },
        confirmation,
      ),
    ).rejects.toMatchObject({ status: 409 })
    expect(resolveUserId).not.toHaveBeenCalled()
    expect(tx.application.create).not.toHaveBeenCalled()
  })

  it("evaluates with the evaluation mode read under the event lock (D-083)", async () => {
    const { repository, tx, application } = setup()
    tx.$queryRaw.mockReset()
    tx.$queryRaw
      .mockResolvedValueOnce([{ evaluationMode: "MANUAL" }])
      .mockResolvedValueOnce([
        { id: "t1", startsOn: new Date("2099-01-01"), endsOn: new Date("2099-01-02") },
      ])
    const evaluate = jest
      .fn()
      .mockReturnValue([[{ termId: "t1", status: "TO_EVALUATE", priceCzk: 1000 }]])

    await repository.saveEvaluated(
      { id: "e1", organizationId: "o1" },
      [application],
      evaluate,
      confirmation,
    )

    expect(evaluate).toHaveBeenCalledWith(expect.anything(), "MANUAL")
  })

  it("connects the deferred account when a waitlisted application is accepted", async () => {
    const { repository, tx, application, resolveUserId } = setup()
    await repository.saveEvaluated(
      { id: "e1", organizationId: "o1" },
      [application],
      () => [[{ termId: "t1", status: "WAITLISTED", priceCzk: 1000 }]],
      confirmation,
    )
    expect(resolveUserId).toHaveBeenCalledTimes(1)
    expect(tx.application.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ user: { connect: { id: "u1" } } }),
      }),
    )
  })

  it("queues one confirmation of the submission with the first application, in the transaction", async () => {
    const { repository, tx, emailJobs, application } = setup()
    tx.application.create.mockResolvedValueOnce({ id: "a1", number: 1 })
    await repository.saveEvaluated(
      { id: "e1", organizationId: "o1" },
      [application],
      () => [[{ termId: "t1", status: "WAITLISTED", priceCzk: 1000 }]],
      confirmation,
    )
    expect(emailJobs.enqueue).toHaveBeenCalledTimes(1)
    expect(emailJobs.enqueue).toHaveBeenCalledWith(tx, [
      expect.objectContaining({
        applicationId: "a1",
        template: "SUBMISSION_CONFIRMATION",
        dedupeKey: "submission-confirmation:a1",
      }),
    ])
  })
})
