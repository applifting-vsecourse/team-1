import { PrismaService } from "@/core/prisma/prisma.service"
import { Transaction } from "@/core/prisma/unit-of-work"
import { OrganizersRepository } from "@/modules/organizers/repositories/organizers.repository"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { mock, mockDeep } from "jest-mock-extended"
import { seedDemoInvitation, seedDemoVideoData } from "./demo-video-data"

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

  it("deletes nothing when an existing account cannot sign in", async () => {
    const prisma = mockDeep<PrismaService>()
    prisma.organization.findUnique.mockResolvedValue(null)
    prisma.user.findUnique.mockResolvedValue({
      accountType: "ADMIN",
      emailVerified: true,
      accounts: [{ password: "hash" }],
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

describe("seedDemoInvitation", () => {
  const organizer = { id: "lucie", accountType: "ORGANIZER", hasMembership: false }

  it.each([
    ["a new address", null],
    ["an organizer left without membership after a reset", organizer],
  ] as const)("creates an invitation for %s", async (_case, account) => {
    const repository = mock<OrganizersRepository>()
    const tx = mock<Transaction>()
    repository.invitationAccount.mockResolvedValue(account)

    await seedDemoInvitation(repository, tx, "jana")

    const email = "lucie.mala@example.com"
    expect(repository.invitationAccount).toHaveBeenCalledWith(email, tx)
    expect(repository.createInvitation).toHaveBeenCalledWith(tx, {
      organizationId: "demo-tabory-modrin",
      email,
      invitedById: "jana",
      tokenHash: expect.any(String),
    })
  })

  it.each([
    ["a participant", { ...organizer, accountType: "PARTICIPANT" }],
    ["an organizer with a membership", { ...organizer, hasMembership: true }],
  ] as const)("skips %s", async (_case, account) => {
    const repository = mock<OrganizersRepository>()
    repository.invitationAccount.mockResolvedValue(account)

    await seedDemoInvitation(repository, mock<Transaction>(), "jana")

    expect(repository.createInvitation).not.toHaveBeenCalled()
  })
})
