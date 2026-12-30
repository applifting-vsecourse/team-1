-- The free first event of an organization has every module on (D-349), also for events that exist
-- already. "First" is the same event as firstEventId(): oldest createdAt, the id breaks a tie.
UPDATE "event"
SET "paymentsEnabled" = true,
    "documentsLogisticsEnabled" = true,
    "economicsEnabled" = true
WHERE "id" IN (
    SELECT DISTINCT ON ("organizationId") "id"
    FROM "event"
    ORDER BY "organizationId", "createdAt", "id" COLLATE "C"
  )
  AND NOT ("paymentsEnabled" AND "documentsLogisticsEnabled" AND "economicsEnabled");
