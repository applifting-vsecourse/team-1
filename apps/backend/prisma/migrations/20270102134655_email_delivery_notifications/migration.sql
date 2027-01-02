-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'EMAIL_DELIVERY';

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "deliveryEventId" TEXT;

-- CreateIndex
CREATE INDEX "notification_deliveryEventId_idx" ON "notification"("deliveryEventId");

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_deliveryEventId_fkey" FOREIGN KEY ("deliveryEventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reading the notification frees the slot for the next incident, independently for each organizer.
CREATE UNIQUE INDEX "notification_unread_delivery_event_key" ON "notification"("userId", "deliveryEventId")
    WHERE "deliveryEventId" IS NOT NULL AND "readAt" IS NULL;
