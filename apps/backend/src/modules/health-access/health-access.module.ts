import { PrismaModule } from "@/core/prisma/prisma.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { EventModulesModule } from "@/shared/event-modules/event-modules.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerHealthAccessController } from "./controllers/organizer-health-access.controller"
import { OrganizerTeamHealthAccessController } from "./controllers/organizer-team-health-access.controller"
import { HealthAccessRepository } from "./repositories/health-access.repository"
import { HealthAccessService } from "./services/health-access.service"

@Module({
  imports: [PrismaModule, AuthModule, OrganizationAccessModule, EventModulesModule],
  controllers: [OrganizerHealthAccessController, OrganizerTeamHealthAccessController],
  providers: [HealthAccessRepository, HealthAccessService],
  exports: [HealthAccessService],
})
export class HealthAccessModule {}
