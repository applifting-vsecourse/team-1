import { PrismaModule } from "@/core/prisma/prisma.module"
import { HealthAccessModule } from "@/modules/health-access/health-access.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { EventModulesModule } from "@/shared/event-modules/event-modules.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerMealsController } from "./controllers/organizer-meals.controller"
import { ParticipantMealsController } from "./controllers/participant-meals.controller"
import { MealsRepository } from "./repositories/meals.repository"
import { MealsService } from "./services/meals.service"

@Module({
  imports: [
    EventModulesModule,
    PrismaModule,
    AuthModule,
    OrganizationAccessModule,
    HealthAccessModule,
  ],
  controllers: [OrganizerMealsController, ParticipantMealsController],
  providers: [MealsRepository, MealsService],
  exports: [MealsService],
})
export class MealsModule {}
