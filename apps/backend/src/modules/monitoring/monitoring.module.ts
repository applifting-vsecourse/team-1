import { PrismaModule } from "@/core/prisma/prisma.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { Module } from "@nestjs/common"
import { MonitoringController } from "./controllers/monitoring.controller"
import { TestErrorController } from "./controllers/test-error.controller"
import { DatabaseStatusRepository } from "./repositories/database-status.repository"
import { MonitoringService } from "./services/monitoring.service"

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [MonitoringController, TestErrorController],
  providers: [MonitoringService, DatabaseStatusRepository],
})
export class MonitoringModule {}
