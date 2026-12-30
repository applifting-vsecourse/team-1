-- CreateEnum
CREATE TYPE "HealthAccessKind" AS ENUM ('VIEWED', 'PRINTED', 'EXPORTED', 'ENTERED', 'CHANGED');

-- CreateEnum
CREATE TYPE "HealthAccessSubject" AS ENUM ('HEALTH', 'MEALS', 'KITCHEN_SUMMARY');

-- CreateTable
CREATE TABLE "health_access_log" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "kind" "HealthAccessKind" NOT NULL,
    "subject" "HealthAccessSubject" NOT NULL,
    "termId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_access_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_access_log_organizationId_idx" ON "health_access_log"("organizationId");

-- CreateIndex
CREATE INDEX "health_access_log_applicationId_createdAt_id_idx" ON "health_access_log"("applicationId", "createdAt", "id");

-- AddForeignKey
ALTER TABLE "health_access_log" ADD CONSTRAINT "health_access_log_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_access_log" ADD CONSTRAINT "health_access_log_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_access_log" ADD CONSTRAINT "health_access_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_access_log" ADD CONSTRAINT "health_access_log_termId_fkey" FOREIGN KEY ("termId") REFERENCES "term"("id") ON DELETE SET NULL ON UPDATE CASCADE;
