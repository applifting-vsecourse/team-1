ALTER TABLE "event"
  ADD COLUMN "scheduledRegistrationAt" TIMESTAMPTZ(3),
  ADD COLUMN "registrationLaunchedAt" TIMESTAMPTZ(3);

-- Preserve every application link that works when the launch requirement is introduced.
UPDATE "event" AS e
SET "registrationLaunchedAt" = CURRENT_TIMESTAMP
WHERE NOT e."evaluationModePending"
  AND EXISTS (
    SELECT 1 FROM "term" AS t
    WHERE t."eventId" = e."id" AND t."cancelledAt" IS NULL
      AND t."startsOn" > (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Prague')::date
  )
  AND NOT EXISTS (
    SELECT 1 FROM "term" AS t
    WHERE t."eventId" = e."id" AND t."cancelledAt" IS NULL
      AND NOT EXISTS (SELECT 1 FROM "room" AS r WHERE r."termId" = t."id")
  );

CREATE INDEX "event_scheduledRegistrationAt_idx" ON "event"("scheduledRegistrationAt");
