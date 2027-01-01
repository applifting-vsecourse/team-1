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
    prisma.organization.findUnique.mockResolvedValue(exists ? ({ id: "demo" } as never) : null)

    await seedDemoVideoData(
      prisma,
      { nodeEnv, stressDataEnabled, superadminEmail: undefined, superadminPassword: undefined },
      mockDeep<BetterAuth>(),
    )

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it.each([
    ["another type", { accountType: "PARTICIPANT" }],
    ["no password", { accounts: [] }],
    ["an unverified e-mail", { emailVerified: false }],
    ["another password", {}],
  ])("deletes nothing when an account has %s", async (_case, difference) => {
    const prisma = mockDeep<PrismaService>()
    prisma.organization.findUnique.mockResolvedValue(null)
    prisma.user.findUnique.mockResolvedValue({
      accountType: "ADMIN",
      emailVerified: true,
      accounts: [{ password: "hash" }],
      ...difference,
    } as never)
    const verify = jest.fn().mockResolvedValue(false)

    await expect(
      seedDemoVideoData(
        prisma,
        {
          nodeEnv: undefined,
          stressDataEnabled: true,
          superadminEmail: undefined,
          superadminPassword: undefined,
        },
        { $context: Promise.resolve({ password: { verify } }) } as never,
      ),
    ).rejects.toThrow("Seed data not created")

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})
