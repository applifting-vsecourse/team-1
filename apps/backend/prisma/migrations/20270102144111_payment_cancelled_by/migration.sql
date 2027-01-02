-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "cancelledById" TEXT;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
