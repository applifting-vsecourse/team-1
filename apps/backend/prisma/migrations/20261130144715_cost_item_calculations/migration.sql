-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "cost_calculation" ADD VALUE 'PER_PARTICIPANT';
ALTER TYPE "cost_calculation" ADD VALUE 'PER_COUNT';

-- AlterTable
ALTER TABLE "cost_item" ADD COLUMN     "quantity" INTEGER;
