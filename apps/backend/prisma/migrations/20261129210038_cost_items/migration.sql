-- CreateEnum
CREATE TYPE "cost_calculation" AS ENUM ('FIXED');

-- CreateTable
CREATE TABLE "cost_item" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "calculation" "cost_calculation" NOT NULL DEFAULT 'FIXED',
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cost_item_eventId_idx" ON "cost_item"("eventId");

-- AddForeignKey
ALTER TABLE "cost_item" ADD CONSTRAINT "cost_item_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_item" ADD CONSTRAINT "cost_item_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_item" ADD CONSTRAINT "cost_item_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "cost_category"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
