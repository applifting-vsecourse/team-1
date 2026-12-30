-- CreateEnum
CREATE TYPE "cancellation_fee_entry_kind" AS ENUM ('WRITTEN', 'EDITED', 'DELETED', 'REFUNDED');

-- AlterTable
ALTER TABLE "income_item" ADD COLUMN     "applicationTermId" TEXT;

-- CreateTable
CREATE TABLE "cancellation_fee_entry" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "applicationTermId" TEXT NOT NULL,
    "kind" "cancellation_fee_entry_kind" NOT NULL,
    "amountCzk" INTEGER NOT NULL,
    "balanceCzk" INTEGER NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cancellation_fee_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cancellation_fee_entry_applicationTermId_idx" ON "cancellation_fee_entry"("applicationTermId");

-- CreateIndex
CREATE UNIQUE INDEX "income_item_applicationTermId_key" ON "income_item"("applicationTermId");

-- AddForeignKey
ALTER TABLE "income_item" ADD CONSTRAINT "income_item_applicationTermId_fkey" FOREIGN KEY ("applicationTermId") REFERENCES "application_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cancellation_fee_entry" ADD CONSTRAINT "cancellation_fee_entry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cancellation_fee_entry" ADD CONSTRAINT "cancellation_fee_entry_applicationTermId_fkey" FOREIGN KEY ("applicationTermId") REFERENCES "application_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cancellation_fee_entry" ADD CONSTRAINT "cancellation_fee_entry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

