import { PrismaService } from "@/core/prisma/prisma.service"
import { User } from "@/generated/prisma/client"
import { AccountType } from "@/shared/auth/domain/identity"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { Config } from "@/shared/config/config.service"
import { createUser } from "./create-user"
import { seedBigEvent } from "./stress/big-event"
import { assignRooms, seedHistoryAndNotifications, seedLogistics } from "./stress/big-event-extras"
import {
  STRESS_MARKER_TOKEN,
  STRESS_ORGANIZATION_NAME,
  STRESS_ORGANIZER_EMAIL,
  STRESS_PARTICIPANT_EMAIL,
  STRESS_PASSWORD,
  StressContext,
} from "./stress/context"
import { seedEdgeEvents, seedManyEvents } from "./stress/edge-events"
import { seedManualEvent } from "./stress/manual-event"
import { createRng, STRESS_SEED } from "./stress/rng"

const TRANSACTION_TIMEOUT_MS = 5 * 60_000

/**
 * Stress data of issue #531: one organizer with their own organization and one participant, both
 * with very large amounts of data. A step of its own, because `seedDatabase` skips a database that
 * already has an organization, which staging does. Never runs under `NODE_ENV=test` (the
 * integration and E2E tests stand on the exact seed); elsewhere only with `STRESS_DATA_ENABLED`.
 * Sends no e-mails. Run it after `seedDatabase`, which skips once any organization exists.
 */
export async function seedStressData(
  prisma: PrismaService,
  config: Pick<Config, "nodeEnv" | "stressDataEnabled">,
  betterAuth: BetterAuth,
): Promise<void> {
  if (config.nodeEnv === "test" || !config.stressDataEnabled) return

  // The marker event cannot change its token; the membership covers a deleted marker event.
  const [markerEvents, memberships] = await Promise.all([
    prisma.event.count({ where: { publicToken: STRESS_MARKER_TOKEN } }),
    prisma.organizationMember.count({ where: { user: { email: STRESS_ORGANIZER_EMAIL } } }),
  ])
  if (markerEvents > 0 || memberships > 0) {
    console.log("Stress data already present — skipping.")
    return
  }

  console.log("Creating stress data")
  const started = Date.now()
  const organizer = await ensureUser(prisma, betterAuth, {
    email: STRESS_ORGANIZER_EMAIL,
    name: "Stres Organizátor",
    accountType: "ORGANIZER",
    password: STRESS_PASSWORD,
  })
  const participant = await ensureUser(prisma, betterAuth, {
    email: STRESS_PARTICIPANT_EMAIL,
    name: "Stres Účastník",
    accountType: "PARTICIPANT",
    password: STRESS_PASSWORD,
  })

  // All or nothing: an interrupted start leaves no half of the data behind for the check above.
  await prisma.$transaction(
    async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: STRESS_ORGANIZATION_NAME,
          bankAccount: "2900123456/2010",
          contactEmail: "stres@example.com",
          contactPhone: "+420 777 123 456",
          members: { create: { userId: organizer.id } },
        },
      })
      const ctx: StressContext = {
        prisma: tx,
        rng: createRng(STRESS_SEED),
        organizer,
        participant,
        organizationId: organization.id,
      }
      const bigEvent = await seedBigEvent(ctx)
      await assignRooms(ctx, bigEvent)
      await seedLogistics(ctx, bigEvent)
      await seedHistoryAndNotifications(ctx, bigEvent)
      await seedManualEvent(ctx)
      await seedEdgeEvents(ctx)
      await seedManyEvents(ctx)
    },
    { timeout: TRANSACTION_TIMEOUT_MS, maxWait: 30_000 },
  )

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`Stress data created in ${seconds} s (accounts in CONTRIBUTING.md).`)
}

/**
 * Creates the account, or reuses the one an unfinished run left. The step only adds data: an
 * account it cannot use is left as it is and the step fails.
 */
export async function ensureUser(
  prisma: PrismaService,
  betterAuth: BetterAuth,
  params: { email: string; name: string; accountType: AccountType; password: string },
): Promise<User> {
  const existing = await prisma.user.findUnique({
    where: { email: params.email },
    include: { accounts: { where: { providerId: "credential" } } },
  })
  if (!existing) return createUser(betterAuth, params)
  const hash = existing.accounts[0]?.password
  const canSignIn =
    existing.accountType === params.accountType &&
    existing.emailVerified &&
    !!hash &&
    (await (await betterAuth.$context).password.verify({ hash, password: params.password }))
  if (canSignIn) return existing
  throw new Error(
    `Seed data not created: account ${params.email} exists and cannot sign in as the seeded one (type, verified e-mail or password).`,
  )
}
