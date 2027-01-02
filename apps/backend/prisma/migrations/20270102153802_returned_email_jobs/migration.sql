-- AlterEnum
ALTER TYPE "email_job_status" ADD VALUE 'RETURNED';

-- AlterTable
ALTER TABLE "email_job" ADD COLUMN     "providerMessageId" TEXT,
ADD COLUMN     "returnedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "email_job_providerMessageId_key" ON "email_job"("providerMessageId");
