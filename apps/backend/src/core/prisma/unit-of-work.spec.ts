import { PrismaService } from "./prisma.service"
import { Transaction, UnitOfWork } from "./unit-of-work"

describe("UnitOfWork", () => {
  const calls: string[] = []
  const client = {
    $queryRaw: jest.fn((sql: TemplateStringsArray, ...values: unknown[]) => {
      calls.push(`${sql.join("?")} [${values.join(",")}]`)
      return Promise.resolve([])
    }),
  }
  const prisma = {
    $transaction: jest.fn((work: (tx: typeof client) => Promise<unknown>) => work(client)),
  }
  const unitOfWork = new UnitOfWork(prisma as unknown as PrismaService)

  beforeEach(() => {
    calls.length = 0
    jest.clearAllMocks()
  })

  it("locks the event before the work runs, in the same transaction", async () => {
    const result = await unitOfWork.forEvent("event-1", (tx: Transaction) => {
      calls.push("work")
      expect(tx).toBe(client)
      return Promise.resolve(42)
    })

    expect(result).toBe(42)
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(calls).toEqual(["SELECT id FROM event WHERE id = ? FOR UPDATE [event-1]", "work"])
  })

  it("locks the organization before the work runs", async () => {
    await unitOfWork.forOrganization("org-1", () => {
      calls.push("work")
      return Promise.resolve()
    })

    expect(calls).toEqual([
      "SELECT id FROM organization WHERE id = ? FOR NO KEY UPDATE [org-1]",
      "work",
    ])
  })

  it("passes a failure of the work on, so the transaction rolls back", async () => {
    await expect(
      unitOfWork.forEvent("event-1", () => Promise.reject(new Error("rejected"))),
    ).rejects.toThrow("rejected")
  })
})
