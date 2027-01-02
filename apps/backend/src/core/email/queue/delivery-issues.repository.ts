import { Prisma } from "@/generated/prisma/client"
import { EMAIL_JOB_OUTDATED } from "./email-job.repository"

const DELIVERY_ISSUE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

// An outdated message is still an issue if it may already have left the queue.
export function deliveryIssues(organizationId: string, eventId: string): Prisma.EmailJobWhereInput {
  const now = new Date()
  return {
    organizationId,
    eventId,
    updatedAt: { gte: new Date(now.getTime() - DELIVERY_ISSUE_WINDOW_MS), lte: now },
    OR: [
      { status: "UNCERTAIN" },
      { status: "FAILED", OR: [{ lastError: null }, { lastError: { not: EMAIL_JOB_OUTDATED } }] },
    ],
  }
}

export async function notifyDeliveryIssue(
  tx: Prisma.TransactionClient,
  job: { id: string; organizationId: string; eventId: string },
): Promise<void> {
  const { id, organizationId, eventId } = job
  const issue = await tx.emailJob.findFirst({
    where: { id, ...deliveryIssues(organizationId, eventId) },
    select: { id: true },
  })
  if (!issue) return

  // The partial index serializes concurrent failures with each other and with marking a row read.
  // Lock memberships until commit so removal cannot finish clearing the bell before this insert.
  await tx.$executeRaw`
    INSERT INTO notification (id, "userId", type, kind, "deliveryEventId", params)
    SELECT gen_random_uuid()::text, m."userId", 'EMAIL_DELIVERY', 'EMAIL_DELIVERY_ISSUE', e.id,
           jsonb_build_object('eventId', e.id, 'eventName', e.name, 'participantName', '', 'count', 1)
    FROM event e
    JOIN organization_member m ON m."organizationId" = e."organizationId"
    JOIN "user" u ON u.id = m."userId" AND u."accountType" = 'ORGANIZER'
    WHERE e.id = ${eventId} AND e."organizationId" = ${organizationId}
    ORDER BY m."userId" FOR KEY SHARE OF m
    ON CONFLICT ("userId", "deliveryEventId") WHERE "deliveryEventId" IS NOT NULL AND "readAt" IS NULL
    DO UPDATE SET params = jsonb_set(EXCLUDED.params, '{count}', to_jsonb((notification.params->>'count')::int + 1))
  `
}
