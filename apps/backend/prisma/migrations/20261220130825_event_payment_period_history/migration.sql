-- CreateTable
CREATE TABLE "event_payment_period_change" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "previousDays" INTEGER NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_payment_period_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_payment_period_change_eventId_idx" ON "event_payment_period_change"("eventId");

-- AddForeignKey
ALTER TABLE "event_payment_period_change" ADD CONSTRAINT "event_payment_period_change_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
