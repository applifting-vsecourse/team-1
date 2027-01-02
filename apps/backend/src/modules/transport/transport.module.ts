import { PrismaModule } from "@/core/prisma/prisma.module"
import { NotificationsModule } from "@/modules/notifications/notifications.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { EventModulesModule } from "@/shared/event-modules/event-modules.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerApplicationTransportController } from "./controllers/organizer-application-transport.controller"
import { OrganizerTransportController } from "./controllers/organizer-transport.controller"
import { ParticipantTransportController } from "./controllers/participant-transport.controller"
import { TransportRepository } from "./repositories/transport.repository"
import { TransportService } from "./services/transport.service"

@Module({
  imports: [
    NotificationsModule,
    EventModulesModule,
    PrismaModule,
    AuthModule,
    OrganizationAccessModule,
  ],
  controllers: [
    OrganizerTransportController,
    OrganizerApplicationTransportController,
    ParticipantTransportController,
  ],
  providers: [TransportService, TransportRepository],
  exports: [TransportService],
})
export class TransportModule {}
