-- AlterTable
ALTER TABLE "health_access_log" ADD COLUMN     "teamMemberId" TEXT,
ALTER COLUMN "applicationId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "health_access_log_teamMemberId_createdAt_id_idx" ON "health_access_log"("teamMemberId", "createdAt", "id");

-- AddForeignKey
ALTER TABLE "health_access_log" ADD CONSTRAINT "health_access_log_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "team_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A record belongs to an application or to a member of the organizing team, never to both or to neither.
ALTER TABLE "health_access_log"
  ADD CONSTRAINT "health_access_log_target_check"
  CHECK (("applicationId" IS NULL) <> ("teamMemberId" IS NULL));
