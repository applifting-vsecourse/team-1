import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { RegistrationLaunchRepository } from "@/modules/applications/repositories/registration-launch.repository"
import { Logger } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

describe(RegistrationLaunchService.name, () => {
  it("skips locking unready events and continues launching after an event fails", async () => {
    const state = {
      registrationScheduleChanged: false,
      scheduledRegistrationAt: new Date("2000-01-01"),
      registrationLaunchedAt: null,
      evaluationModePending: false,
      terms: [{ startsOn: new Date("2099-01-01"), endsOn: new Date("2099-01-05"), roomCount: 1 }],
    }
    const failure = new Error("Unable to acquire event lock")
    const forEvent = jest.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined)
    const repository = {
      findDueStates: jest.fn().mockResolvedValue([
        { id: "unready", state: { ...state, evaluationModePending: true } },
        { id: "broken", state },
        { id: "ready", state },
      ]),
    }
    const service = new RegistrationLaunchService(
      repository as unknown as RegistrationLaunchRepository,
      { forEvent } as unknown as UnitOfWork,
    )
    const logError = jest.spyOn(Logger.prototype, "error").mockImplementation(() => {})

    try {
      await service.launchDue()

      expect(forEvent).toHaveBeenCalledTimes(2)
      expect(forEvent).toHaveBeenNthCalledWith(1, "broken", expect.any(Function))
      expect(forEvent).toHaveBeenNthCalledWith(2, "ready", expect.any(Function))
      expect(logError).toHaveBeenCalledWith(expect.stringContaining("broken"), failure)
    } finally {
      logError.mockRestore()
    }
  })
})
