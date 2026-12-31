-- CreateEnum
CREATE TYPE "document_upload_status" AS ENUM ('PENDING_REVIEW', 'RETURNED', 'ACCEPTED');

-- AlterEnum
ALTER TYPE "HealthAccessSubject" ADD VALUE 'DOCUMENT';

-- AlterEnum
ALTER TYPE "email_job_template" ADD VALUE 'DOCUMENT_RETURNED';

-- CreateTable
CREATE TABLE "event_document" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dueDate" DATE,
    "formFileName" TEXT,
    "formContentType" TEXT,
    "formData" BYTEA,
    "acceptsUpload" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_document" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "eventDocumentId" TEXT NOT NULL,
    "paperSubmittedAt" TIMESTAMP(3),
    "paperSubmittedById" TEXT,
    "fileName" TEXT,
    "contentType" TEXT,
    "data" BYTEA,
    "uploadedAt" TIMESTAMP(3),
    "status" "document_upload_status",
    "returnReason" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,

    CONSTRAINT "application_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_document_eventId_position_idx" ON "event_document"("eventId", "position");

-- CreateIndex
CREATE INDEX "application_document_eventDocumentId_idx" ON "application_document"("eventDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "application_document_applicationId_eventDocumentId_key" ON "application_document"("applicationId", "eventDocumentId");

-- AddForeignKey
ALTER TABLE "event_document" ADD CONSTRAINT "event_document_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_document" ADD CONSTRAINT "application_document_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_document" ADD CONSTRAINT "application_document_eventDocumentId_fkey" FOREIGN KEY ("eventDocumentId") REFERENCES "event_document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_document" ADD CONSTRAINT "application_document_paperSubmittedById_fkey" FOREIGN KEY ("paperSubmittedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_document" ADD CONSTRAINT "application_document_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
