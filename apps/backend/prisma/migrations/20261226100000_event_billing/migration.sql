-- CreateEnum
CREATE TYPE "EventBillingStatus" AS ENUM ('UNBILLED', 'BILLED', 'PAID');

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "billingCity" TEXT,
ADD COLUMN     "billingDic" TEXT,
ADD COLUMN     "billingIco" TEXT,
ADD COLUMN     "billingName" TEXT,
ADD COLUMN     "billingPostalCode" TEXT,
ADD COLUMN     "billingStreet" TEXT;

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "billedAt" TIMESTAMPTZ(3),
ADD COLUMN     "billingStatus" "EventBillingStatus" NOT NULL DEFAULT 'UNBILLED',
ADD COLUMN     "dueOn" DATE,
ADD COLUMN     "feeBaseCzk" INTEGER,
ADD COLUMN     "feeParticipants" INTEGER,
ADD COLUMN     "feePricePerParticipantCzk" INTEGER,
ADD COLUMN     "feeTotalCzk" INTEGER,
ADD COLUMN     "feeVatCzk" INTEGER,
ADD COLUMN     "invoiceCustomer" JSONB,
ADD COLUMN     "invoiceNumber" TEXT,
ADD COLUMN     "paidAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "invoice_counter" (
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL,

    CONSTRAINT "invoice_counter_pkey" PRIMARY KEY ("year")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_invoiceNumber_key" ON "event"("invoiceNumber");

