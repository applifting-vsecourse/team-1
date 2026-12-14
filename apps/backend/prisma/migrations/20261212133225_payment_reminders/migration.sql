-- AlterEnum
ALTER TYPE "email_job_template" ADD VALUE 'PAYMENT_OVERDUE';

-- AlterTable
ALTER TABLE "application" ADD COLUMN     "paymentReminderDisabledAt" TIMESTAMP(3),
ADD COLUMN     "paymentReminderDisabledById" TEXT;

-- AlterTable
ALTER TABLE "application_term" ADD COLUMN     "paymentReminderDeliveredAt" TIMESTAMP(3),
ADD COLUMN     "paymentReminderSentById" TEXT;

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "automaticPaymentReminder" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_paymentReminderDisabledById_fkey" FOREIGN KEY ("paymentReminderDisabledById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_term" ADD CONSTRAINT "application_term_paymentReminderSentById_fkey" FOREIGN KEY ("paymentReminderSentById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
