import { PrismaService } from "@/core/prisma/prisma.service"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { isEmail } from "class-validator"
import { mockDeep } from "jest-mock-extended"
import { ensureUser, seedStressData } from "./stress-data"
import { BIG, bigTerms } from "./stress/big-event"
import { buildEvent, StressPayment } from "./stress/builder"
import { longEmail } from "./stress/texts"

describe("ensureUser", () => {
  const params = {
    email: "organizer@example.com",
    name: "Organizer",
    accountType: "ORGANIZER",
    password: "test-password",
  } as const
  const user = { id: "organizer", name: params.name, email: params.email }
  const existing = {
    ...user,
    accountType: params.accountType,
    emailVerified: true,
    accounts: [{ password: "hash" }],
  }
  const prisma = mockDeep<PrismaService>()
  const context = mockDeep<Awaited<BetterAuth["$context"]>>()
  const betterAuth: BetterAuth = mockDeep<BetterAuth>()
  betterAuth.$context = Promise.resolve(context)

  beforeEach(() => {
    prisma.user.findUnique.mockReset().mockResolvedValue(existing as never)
    context.password.verify.mockReset().mockResolvedValue(true)
  })

  it.each([
    ["another type", { accountType: "PARTICIPANT" }],
    ["an unverified e-mail", { emailVerified: false }],
    ["no credential", { accounts: [] }],
    ["no password", { accounts: [{ password: null }] }],
  ])("rejects an account with %s", async (_case, difference) => {
    prisma.user.findUnique.mockResolvedValue({ ...existing, ...difference } as never)

    await expect(ensureUser(prisma, betterAuth, params)).rejects.toThrow("Seed data not created")
  })

  it("rejects a verified organizer with a different password", async () => {
    context.password.verify.mockResolvedValue(false)

    await expect(ensureUser(prisma, betterAuth, params)).rejects.toThrow("Seed data not created")
  })

  it("reuses a verified organizer with the expected password", async () => {
    await expect(ensureUser(prisma, betterAuth, params)).resolves.toEqual(user)
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: params.email },
      select: expect.objectContaining({
        accounts: expect.objectContaining({ where: { providerId: "credential" } }),
      }),
    })
    expect(context.password.verify).toHaveBeenCalledWith({
      hash: "hash",
      password: params.password,
    })
  })
})

describe("seedStressData", () => {
  const betterAuth = mockDeep<BetterAuth>()

  beforeEach(() => jest.spyOn(console, "log").mockImplementation(() => undefined))
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ["under NODE_ENV=test, even when switched on", "test", true],
    ["locally without the switch", "development", false],
    ["without NODE_ENV and without the switch", undefined, false],
  ])("does not touch the database %s", async (_case, nodeEnv, stressDataEnabled) => {
    const prisma = mockDeep<PrismaService>()

    await seedStressData(prisma, { nodeEnv, stressDataEnabled }, betterAuth)

    expect(prisma.event.count).not.toHaveBeenCalled()
    expect(prisma.organizationMember.count).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it.each([
    ["the marker event exists", 1, 0],
    ["the stress organizer already has an organization", 0, 1],
  ])("skips when %s", async (_case, events, memberships) => {
    const prisma = mockDeep<PrismaService>()
    prisma.event.count.mockResolvedValue(events)
    prisma.organizationMember.count.mockResolvedValue(memberships)

    await seedStressData(prisma, { nodeEnv: undefined, stressDataEnabled: true }, betterAuth)

    expect(prisma.user.findUnique).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
    expect(console.log).toHaveBeenCalledWith("Stress data already present — skipping.")
  })

  it("leaves an account it cannot use as it is", async () => {
    const prisma = mockDeep<PrismaService>()
    prisma.event.count.mockResolvedValue(0)
    prisma.organizationMember.count.mockResolvedValue(0)
    prisma.user.findUnique.mockResolvedValue({
      accountType: "PARTICIPANT",
      accounts: [],
    } as never)

    await expect(
      seedStressData(prisma, { nodeEnv: undefined, stressDataEnabled: true }, betterAuth),
    ).rejects.toThrow("Seed data not created")

    expect(prisma.user.delete).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})

// Two confirmed terms for 100 and 200 CZK; the first one starts later than the second.
async function paidPerTerm(payment: StressPayment): Promise<number[]> {
  const prisma = mockDeep<PrismaService>()
  prisma.event.create.mockResolvedValue({ id: "event" } as never)
  const rooms = [{ name: "Room", capacity: 1, gender: "FEMALE" as const }]

  await buildEvent(prisma, {
    organizationId: "organization",
    recordedById: "organizer",
    publicToken: "stress-test",
    name: "Event",
    evaluationMode: "AUTOMATIC",
    terms: [
      { name: null, startsOn: "2999-02-01", endsOn: "2999-02-02", priceCzk: 100, rooms },
      { name: null, startsOn: "2999-01-01", endsOn: "2999-01-02", priceCzk: 200, rooms },
    ],
    applicants: [
      {
        firstName: "Jana",
        lastName: "Nováková",
        birthDate: "2000-01-01",
        gender: "FEMALE",
        email: "stress-a@example.com",
        termIndexes: [0, 1],
        payment,
      },
    ],
  })

  const rows = prisma.payment.createMany.mock.calls[0][0]?.data as {
    applicationTermId: string
    amountCzk: number
  }[]
  const paid = new Map<string, number>()
  for (const row of rows) {
    paid.set(row.applicationTermId, (paid.get(row.applicationTermId) ?? 0) + row.amountCzk)
  }
  return [...paid.values()].sort((a, b) => a - b)
}

describe("stress data payments", () => {
  it("returns an overpayment on the term the allocation left it on", async () => {
    expect(await paidPerTerm({ kind: "refund", extraCzk: 50 })).toEqual([100, 200])
  })

  it("splits each instalment over what the earlier ones left to pay", async () => {
    expect(await paidPerTerm({ kind: "parts", count: 4 })).toEqual([100, 200])
  })
})

describe("stress data e-mails", () => {
  // Every length of the number in the prefix the big event uses, so each padding case.
  it.each([0, 53, 530, 1484])("keeps the longest address valid (applicant %i)", (index) => {
    const email = longEmail(`stress.p${index}`)

    expect(email).toHaveLength(254)
    expect(isEmail(email)).toBe(true)
  })
})

// The expiry job cancels, and e-mails, everyone waitlisted in a term that has started.
describe("stress data waitlist", () => {
  it("keeps every term of the big event but the past one far in the future", () => {
    const starts = bigTerms(100)
      .filter((_, index) => index !== BIG.past)
      .map((term) => term.startsOn)

    expect(starts.every((startsOn) => startsOn >= "2028-01-01")).toBe(true)
  })

  it("seeds nobody as waitlisted in a term that has started", async () => {
    const prisma = mockDeep<PrismaService>()
    prisma.event.create.mockResolvedValue({ id: "event" } as never)
    const full = { name: null, priceCzk: 100, rooms: [] }

    await buildEvent(prisma, {
      organizationId: "organization",
      recordedById: "organizer",
      publicToken: "stress-test",
      name: "Event",
      evaluationMode: "AUTOMATIC",
      terms: [
        { ...full, startsOn: "2020-01-01", endsOn: "2020-01-02" },
        { ...full, startsOn: "2999-01-01", endsOn: "2999-01-02" },
      ],
      applicants: [
        {
          firstName: "Jana",
          lastName: "Nováková",
          birthDate: "2000-01-01",
          gender: "FEMALE",
          email: "stress-a@example.com",
          termIndexes: [0, 1],
        },
      ],
    })

    const [call] = prisma.applicationTerm.createMany.mock.calls
    expect(call[0]?.data).toEqual([
      expect.objectContaining({ status: "CANCELLED" }),
      expect.objectContaining({ status: "WAITLISTED" }),
    ])
  })
})
