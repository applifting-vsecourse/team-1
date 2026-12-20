-- AlterTable
ALTER TABLE "event" ADD COLUMN     "registrationLaunchedAt" TIMESTAMPTZ(3),
ADD COLUMN     "scheduledRegistrationAt" TIMESTAMPTZ(3);

-- Preserve links from the automatic launch era, including events that have since
-- lost capacity or whose terms have all started.
UPDATE "event" AS e
SET "registrationLaunchedAt" = CURRENT_TIMESTAMP,
    "setupCompleted" = true
WHERE e."setupCompleted"
  OR EXISTS (SELECT 1 FROM "application" AS a WHERE a."eventId" = e."id")
  OR (
    NOT e."evaluationModePending"
    AND EXISTS (
      SELECT 1 FROM "term" AS t
      WHERE t."eventId" = e."id" AND t."cancelledAt" IS NULL
    )
    AND NOT EXISTS (
      SELECT 1 FROM "term" AS t
      WHERE t."eventId" = e."id" AND t."cancelledAt" IS NULL
        AND NOT EXISTS (SELECT 1 FROM "room" AS r WHERE r."termId" = t."id")
    )
  );

-- CreateIndex
CREATE INDEX "event_scheduledRegistrationAt_idx" ON "event"("scheduledRegistrationAt");
