import { PrismaModule } from "@/core/prisma/prisma.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerCostCategoriesController } from "./controllers/organizer-cost-categories.controller"
import { OrganizerCostItemsController } from "./controllers/organizer-cost-items.controller"
import { CostCategoriesRepository } from "./repositories/cost-categories.repository"
import { CostItemsRepository } from "./repositories/cost-items.repository"
import { CostCategoriesService } from "./services/cost-categories.service"
import { CostItemsService } from "./services/cost-items.service"

@Module({
  imports: [PrismaModule, AuthModule, OrganizationAccessModule],
  controllers: [OrganizerCostCategoriesController, OrganizerCostItemsController],
  providers: [
    CostCategoriesRepository,
    CostCategoriesService,
    CostItemsRepository,
    CostItemsService,
  ],
})
export class EconomicsModule {}
