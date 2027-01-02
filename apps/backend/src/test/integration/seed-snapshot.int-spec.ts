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
    let restoreError: unknown
    try {
      await prisma.$transaction(async (reader) => {
        await reader.$queryRaw`SELECT id FROM application_term LIMIT 1`
        await reader.$executeRaw`SET LOCAL lock_timeout = '500ms'`
        restore = resetAndSeed(prisma).catch((error: unknown) => {
          restoreError = error
        })

        // The transaction holds the marker across all retries, even between sleeps.
        const deadline = Date.now() + 3000
        let attempted = false
        while (!attempted && Date.now() < deadline) {
          const [activity] = await reader.$queryRaw<{ attempted: boolean }[]>`
            SELECT EXISTS (
              SELECT 1 FROM pg_locks
              WHERE locktype = 'advisory' AND mode = 'ShareLock' AND granted
                AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
                AND classid = 0 AND objsubid = 1
                AND objid = 'seed_snapshot.restore()'::regprocedure::oid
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
    if (restoreError) throw restoreError
  })
})
