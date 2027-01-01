-- AlterTable
ALTER TABLE "expense" ADD COLUMN     "fromReserve" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "event_reserve" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_reserve_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_reserve_eventId_key" ON "event_reserve"("eventId");

-- AddForeignKey
ALTER TABLE "event_reserve" ADD CONSTRAINT "event_reserve_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_reserve" ADD CONSTRAINT "event_reserve_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "recorded_expense_draft" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,

    CONSTRAINT "recorded_expense_draft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recorded_expense_draft_eventId_idx" ON "recorded_expense_draft"("eventId");

-- AddForeignKey
ALTER TABLE "recorded_expense_draft" ADD CONSTRAINT "recorded_expense_draft_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorded_expense_draft" ADD CONSTRAINT "recorded_expense_draft_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Older clients already used the SHA-256 digest of a scoped draft key as the expense ID.
INSERT INTO "recorded_expense_draft" ("id", "organizationId", "eventId")
SELECT "id", "organizationId", "eventId" FROM "expense" WHERE "id" ~ '^[0-9a-f]{64}$';
