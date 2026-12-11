import { PrismaModule } from "@/core/prisma/prisma.module"
import { Module } from "@nestjs/common"
import { MonitoringController } from "./controllers/monitoring.controller"
import { DatabaseStatusRepository } from "./repositories/database-status.repository"
import { MonitoringService } from "./services/monitoring.service"

@Module({
  imports: [PrismaModule],
  controllers: [MonitoringController],
  providers: [MonitoringService, DatabaseStatusRepository],
})
export class MonitoringModule {}
