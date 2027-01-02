import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import type { DeliveryIssueNotification } from "./domain/delivery-issue"
import type { BounceJob, PermanentBounce, ReturnedJob } from "./domain/permanent-bounce"

type EventScope = { organizationId: string; eventId: string }

export async function finishFailedJob(
  tx: Transaction,
  id: string,
  status: "FAILED" | "UNCERTAIN",
  error: string,
): Promise<EventScope | undefined> {
  // A repeated report for a job already settled must not increment the bell a second time.
  const [job] = await prismaTransaction(tx).emailJob.updateManyAndReturn({
    where: { id, status: "SENDING" },
    data: { status, lockedAt: null, lastError: error },
    select: { organizationId: true, eventId: true },
  })
  return job
}

export async function notifyDeliveryIssue(
  tx: Transaction,
  { organizationId, eventId }: EventScope,
  notice: DeliveryIssueNotification,
): Promise<void> {
  // The partial index serializes concurrent failures with each other and with marking a row read.
  // Lock memberships until commit so removal cannot finish clearing the bell before this insert.
  await prismaTransaction(tx).$executeRaw`
    INSERT INTO notification (id, "userId", type, kind, "deliveryEventId", params)
    SELECT gen_random_uuid()::text, m."userId", ${notice.type}::"NotificationType", ${notice.kind}, e.id,
           jsonb_build_object('eventId', e.id, 'eventName', e.name, 'participantName', '', 'count', 1)
    FROM event e
    JOIN organization_member m ON m."organizationId" = e."organizationId"
    JOIN "user" u ON u.id = m."userId" AND u."accountType" = ${notice.accountType}::account_type
    WHERE e.id = ${eventId} AND e."organizationId" = ${organizationId}
    ORDER BY m."userId" FOR KEY SHARE OF m
    ON CONFLICT ("userId", "deliveryEventId") WHERE "deliveryEventId" IS NOT NULL AND "readAt" IS NULL
    DO UPDATE SET params = jsonb_set(EXCLUDED.params, '{count}', to_jsonb((notification.params->>'count')::int + 1))
  `
}

export async function findBounceJob(
  tx: Transaction,
  { jobId, providerMessageId }: PermanentBounce,
): Promise<BounceJob | null> {
  return prismaTransaction(tx).emailJob.findUnique({
    where: jobId ? { id: jobId } : { providerMessageId },
    select: { id: true, status: true, providerMessageId: true },
  })
}

export async function finishReturnedJob(
  tx: Transaction,
  { id, providerMessageId, status, returnedAt }: ReturnedJob,
): Promise<EventScope | undefined> {
  // Only the first of two concurrent reports that both read SENT can claim the notification.
  const [job] = await prismaTransaction(tx).emailJob.updateManyAndReturn({
    where: { id, providerMessageId, status: "SENT" },
    data: { status, returnedAt },
    select: { organizationId: true, eventId: true },
  })
  return job
}
