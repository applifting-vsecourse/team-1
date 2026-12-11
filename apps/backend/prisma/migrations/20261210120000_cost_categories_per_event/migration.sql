-- DropIndex
DROP INDEX "cost_category_organizationId_defaultKey_key";

-- AlterTable. "copiedFrom" only serves to move the items over and is dropped below.
ALTER TABLE "cost_category" ADD COLUMN "eventId" TEXT, ADD COLUMN "copiedFrom" TEXT;

-- Every existing event gets the six default categories under their original names (no stored
-- name), even where its organization had renamed one; one it had removed comes back (D-280).
INSERT INTO "cost_category" ("id", "organizationId", "eventId", "defaultKey", "name", "position", "createdAt", "copiedFrom")
SELECT gen_random_uuid()::text, e."organizationId", e."id", d."key"::"cost_category_key", NULL,
    COALESCE(c."position", d."position"), COALESCE(c."createdAt", CURRENT_TIMESTAMP), c."id"
FROM "event" e
CROSS JOIN (VALUES
    ('VENUE', 0),
    ('TRANSPORT', 1),
    ('FOOD', 2),
    ('STAFF', 3),
    ('MATERIALS_AND_PROGRAMME', 4),
    ('OTHER', 5)
) AS d("key", "position")
LEFT JOIN "cost_category" c
    ON c."organizationId" = e."organizationId" AND c."defaultKey" = d."key"::"cost_category_key" AND c."eventId" IS NULL;

-- A category of the organizer's own goes only to the events with a cost item in it; unused ones
-- disappear (D-280).
INSERT INTO "cost_category" ("id", "organizationId", "eventId", "name", "position", "createdAt", "copiedFrom")
SELECT gen_random_uuid()::text, e."organizationId", e."id", c."name", c."position", c."createdAt", c."id"
FROM "cost_category" c
JOIN "event" e ON e."organizationId" = c."organizationId"
WHERE c."eventId" IS NULL AND c."defaultKey" IS NULL
    AND EXISTS (SELECT 1 FROM "cost_item" i WHERE i."eventId" = e."id" AND i."categoryId" = c."id");

-- Items stay in their category: now the copy of their own event.
UPDATE "cost_item" i SET "categoryId" = c."id"
FROM "cost_category" c
WHERE c."eventId" = i."eventId" AND c."copiedFrom" = i."categoryId";

DELETE FROM "cost_category" WHERE "eventId" IS NULL;

ALTER TABLE "cost_category" DROP COLUMN "copiedFrom", ALTER COLUMN "eventId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "cost_category_eventId_defaultKey_key" ON "cost_category"("eventId", "defaultKey");

-- AddForeignKey
ALTER TABLE "cost_category" ADD CONSTRAINT "cost_category_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
