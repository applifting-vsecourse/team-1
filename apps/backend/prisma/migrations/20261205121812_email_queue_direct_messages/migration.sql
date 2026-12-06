-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "email_job_template" ADD VALUE 'SUBMISSION_CONFIRMATION';
ALTER TYPE "email_job_template" ADD VALUE 'CHANGE_REQUEST_STATUS';
ALTER TYPE "email_job_template" ADD VALUE 'PAYMENT_CORRECTION';
