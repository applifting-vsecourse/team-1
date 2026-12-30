import { PrismaModule } from "@/core/prisma/prisma.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { Module } from "@nestjs/common"
import { NotificationsController } from "./controllers/notifications.controller"
import { LockedRequirementsNotificationsRepository } from "./repositories/locked-requirements-notifications.repository"
import { NotificationsRepository } from "./repositories/notifications.repository"
import { LockedRequirementsNotificationsService } from "./services/locked-requirements-notifications.service"
import { NotificationsService } from "./services/notifications.service"

/** The repository is exported: changes write their notification in their own transaction. */
@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationsRepository,
    LockedRequirementsNotificationsRepository,
    LockedRequirementsNotificationsService,
  ],
  exports: [
    NotificationsRepository,
    LockedRequirementsNotificationsRepository,
    LockedRequirementsNotificationsService,
  ],
})
export class NotificationsModule {}
