-- CreateEnum
CREATE TYPE "IncomeItemKind" AS ENUM ('OTHER', 'CANCELLATION_FEE');

-- CreateTable
CREATE TABLE "income_item" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "kind" "IncomeItemKind" NOT NULL DEFAULT 'OTHER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "income_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "income_item_eventId_idx" ON "income_item"("eventId");

-- AddForeignKey
ALTER TABLE "income_item" ADD CONSTRAINT "income_item_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "income_item" ADD CONSTRAINT "income_item_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
