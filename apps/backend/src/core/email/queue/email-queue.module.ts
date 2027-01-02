import { PrismaModule } from "@/core/prisma/prisma.module"
import { Module } from "@nestjs/common"
import { EmailFailureService } from "./email-failure.service"
import { PrismaEmailJobRepository } from "./prisma-email-job.repository"

@Module({
  imports: [PrismaModule],
  providers: [PrismaEmailJobRepository, EmailFailureService],
  exports: [PrismaEmailJobRepository, EmailFailureService],
})
export class EmailQueueModule {}
