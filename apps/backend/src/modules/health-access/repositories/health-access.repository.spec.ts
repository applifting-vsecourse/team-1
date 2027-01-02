import { PrismaService } from "@/core/prisma/prisma.service"
import { HealthAccessRepository } from "@/modules/health-access/repositories/health-access.repository"

describe("HealthAccessRepository.page", () => {
  it("reads the count and the rows from one snapshot", async () => {
    const transaction = jest.fn().mockResolvedValue([21, []])
    const prisma = {
      $transaction: transaction,
      healthAccessLog: { count: jest.fn(), findMany: jest.fn() },
    } as unknown as PrismaService

    await expect(
      new HealthAccessRepository(prisma).page("o1", { applicationId: "a1" }, 1),
    ).resolves.toEqual({
      total: 21,
      items: [],
    })
    expect(transaction).toHaveBeenCalledWith(expect.any(Array), {
      isolationLevel: "RepeatableRead",
    })
  })
})
