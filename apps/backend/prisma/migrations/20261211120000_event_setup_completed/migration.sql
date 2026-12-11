ALTER TABLE "event" ADD COLUMN "setupCompleted" BOOLEAN NOT NULL DEFAULT false;

-- Preserve completed setups already present when this migration is applied.
UPDATE "event" AS e
SET "setupCompleted" = true
WHERE NOT e."evaluationModePending"
  AND EXISTS (
    SELECT 1 FROM "term" AS t
    WHERE t."eventId" = e."id" AND t."cancelledAt" IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM "term" AS t
    WHERE t."eventId" = e."id" AND t."cancelledAt" IS NULL
      AND NOT EXISTS (SELECT 1 FROM "room" AS r WHERE r."termId" = t."id")
  );
