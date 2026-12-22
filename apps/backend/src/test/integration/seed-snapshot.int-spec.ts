import { PrismaService } from "@/core/prisma/prisma.service"
import { connectTestPrisma, resetAndSeed } from "./test-api"

describe("restoring the integration database", () => {
  let prisma: PrismaService

  beforeAll(async () => {
    prisma = await connectTestPrisma()
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("releases partial table locks while a background query finishes reading", async () => {
    let restore: Promise<void> | undefined
    try {
      await prisma.$transaction(async (reader) => {
        await reader.$queryRaw`SELECT id FROM application_term LIMIT 1`
        await reader.$executeRaw`SET LOCAL lock_timeout = '500ms'`
        restore = resetAndSeed(prisma)

        // Enter the second read only once the reset has reached the conflicting locks.
        const deadline = Date.now() + 3000
        let attempted = false
        while (!attempted && Date.now() < deadline) {
          await reader.$executeRaw`SELECT pg_stat_clear_snapshot()`
          const [activity] = await reader.$queryRaw<{ attempted: boolean }[]>`
            SELECT EXISTS (
              SELECT 1 FROM pg_stat_activity
              WHERE datname = current_database()
                AND query = 'SELECT seed_snapshot.restore()'
                AND wait_event IN ('PgSleep', 'relation')
            ) AS attempted`
          attempted = activity.attempted
          if (!attempted) await new Promise((resolve) => setTimeout(resolve, 10))
        }
        expect(attempted).toBe(true)
        await reader.$queryRaw`SELECT id FROM account LIMIT 1`
      })
    } finally {
      await restore
    }
  })
})
