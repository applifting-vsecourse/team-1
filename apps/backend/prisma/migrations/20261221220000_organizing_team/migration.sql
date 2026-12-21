-- AlterTable
ALTER TABLE "room_assignment" ADD COLUMN     "teamMemberTermId" TEXT,
ALTER COLUMN "applicationTermId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "team_member" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "function" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "gender" "gender" NOT NULL,
    "allergies" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_member_term" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "teamMemberId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,

    CONSTRAINT "team_member_term_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_MealOptionToTeamMember" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_MealOptionToTeamMember_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "team_member_organizationId_idx" ON "team_member"("organizationId");

-- CreateIndex
CREATE INDEX "team_member_eventId_idx" ON "team_member"("eventId");

-- CreateIndex
CREATE INDEX "team_member_term_organizationId_idx" ON "team_member_term"("organizationId");

-- CreateIndex
CREATE INDEX "team_member_term_termId_idx" ON "team_member_term"("termId");

-- CreateIndex
CREATE UNIQUE INDEX "team_member_term_teamMemberId_termId_key" ON "team_member_term"("teamMemberId", "termId");

-- CreateIndex
CREATE INDEX "_MealOptionToTeamMember_B_index" ON "_MealOptionToTeamMember"("B");

-- CreateIndex
CREATE UNIQUE INDEX "room_assignment_teamMemberTermId_key" ON "room_assignment"("teamMemberTermId");

-- AddForeignKey
ALTER TABLE "room_assignment" ADD CONSTRAINT "room_assignment_teamMemberTermId_fkey" FOREIGN KEY ("teamMemberTermId") REFERENCES "team_member_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_member" ADD CONSTRAINT "team_member_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_member" ADD CONSTRAINT "team_member_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_member_term" ADD CONSTRAINT "team_member_term_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_member_term" ADD CONSTRAINT "team_member_term_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "team_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_member_term" ADD CONSTRAINT "team_member_term_termId_fkey" FOREIGN KEY ("termId") REFERENCES "term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MealOptionToTeamMember" ADD CONSTRAINT "_MealOptionToTeamMember_A_fkey" FOREIGN KEY ("A") REFERENCES "meal_option"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MealOptionToTeamMember" ADD CONSTRAINT "_MealOptionToTeamMember_B_fkey" FOREIGN KEY ("B") REFERENCES "team_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A bed belongs to exactly one occupant: a participant's term or a team member's term (US-93).
ALTER TABLE "room_assignment" ADD CONSTRAINT "room_assignment_one_occupant"
  CHECK (num_nonnulls("applicationTermId", "teamMemberTermId") = 1);
