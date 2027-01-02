import { Prisma } from "@/generated/prisma/client"
import type { deliveryIssueNotification } from "./delivery-policy"

export async function notifyDeliveryIssue(
  tx: Prisma.TransactionClient,
  { organizationId, eventId }: { organizationId: string; eventId: string },
  notice: NonNullable<ReturnType<typeof deliveryIssueNotification>>,
): Promise<void> {
  // The partial index serializes concurrent failures with each other and with marking a row read.
  // Lock memberships until commit so removal cannot finish clearing the bell before this insert.
  await tx.$executeRaw`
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
