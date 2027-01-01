import { PrismaService } from "@/core/prisma/prisma.service"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { mockDeep } from "jest-mock-extended"
import { seedDemoVideoData } from "./demo-video-data"

// Jest cannot load the ES module pdfkit depends on, and no PDF is made here.
jest.mock("pdfkit", () => jest.fn())

describe("seedDemoVideoData", () => {
  beforeEach(() => jest.spyOn(console, "log").mockImplementation(() => undefined))
  afterEach(() => jest.restoreAllMocks())

  // The step deletes the data it replaces, so it must never start where it does not belong.
  it.each([
    ["under NODE_ENV=test", "test", true, false],
    ["without the switch", undefined, false, false],
    ["when the demo organization exists", undefined, true, true],
  ])("changes nothing %s", async (_case, nodeEnv, stressDataEnabled, exists) => {
    const prisma = mockDeep<PrismaService>()
    prisma.organization.findFirst.mockResolvedValue(exists ? ({ id: "demo" } as never) : null)

    await seedDemoVideoData(
      prisma,
      { nodeEnv, stressDataEnabled, superadminEmail: undefined, superadminPassword: undefined },
      mockDeep<BetterAuth>(),
    )

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})
