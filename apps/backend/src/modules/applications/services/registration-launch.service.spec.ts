import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { RegistrationLaunchRepository } from "@/modules/applications/repositories/registration-launch.repository"
import { Logger } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

describe(RegistrationLaunchService.name, () => {
  it("continues launching due events after an event fails", async () => {
    const failure = new Error("Unable to acquire event lock")
    const forEvent = jest.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined)
    const repository = { dueEventIds: jest.fn().mockResolvedValue(["broken", "ready"]) }
    const service = new RegistrationLaunchService(
      repository as unknown as RegistrationLaunchRepository,
      { forEvent } as unknown as UnitOfWork,
    )
    const logError = jest.spyOn(Logger.prototype, "error").mockImplementation(() => {})

    try {
      await service.launchDue()

      expect(forEvent).toHaveBeenNthCalledWith(1, "broken", expect.any(Function))
      expect(forEvent).toHaveBeenNthCalledWith(2, "ready", expect.any(Function))
      expect(logError).toHaveBeenCalledWith(expect.stringContaining("broken"), failure)
    } finally {
      logError.mockRestore()
    }
  })
})
