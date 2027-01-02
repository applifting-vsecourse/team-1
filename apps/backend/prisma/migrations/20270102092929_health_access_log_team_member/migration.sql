-- AlterTable
ALTER TABLE "health_access_log" ADD COLUMN     "teamMemberId" TEXT,
ADD COLUMN     "teamMemberName" TEXT,
ALTER COLUMN "applicationId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "health_access_log_teamMemberId_createdAt_id_idx" ON "health_access_log"("teamMemberId", "createdAt", "id");

-- AddForeignKey
ALTER TABLE "health_access_log" ADD CONSTRAINT "health_access_log_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "team_member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A record belongs to an application or to a member of the organizing team, never to both. The member's
-- records outlive the member (D-405): the link is cleared and the name snapshot remains.
ALTER TABLE "health_access_log"
  ADD CONSTRAINT "health_access_log_target_check"
  CHECK (
    ("applicationId" IS NOT NULL AND "teamMemberId" IS NULL AND "teamMemberName" IS NULL)
    OR ("applicationId" IS NULL AND ("teamMemberId" IS NOT NULL OR "teamMemberName" IS NOT NULL))
  );
