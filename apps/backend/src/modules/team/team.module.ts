import { PrismaModule } from "@/core/prisma/prisma.module"
import { HealthAccessModule } from "@/modules/health-access/health-access.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { TeamController } from "./controllers/team.controller"
import { TeamRepository } from "./repositories/team.repository"
import { TeamService } from "./services/team.service"

@Module({
  imports: [PrismaModule, AuthModule, OrganizationAccessModule, HealthAccessModule],
  controllers: [TeamController],
  providers: [TeamRepository, TeamService],
})
export class TeamModule {}
